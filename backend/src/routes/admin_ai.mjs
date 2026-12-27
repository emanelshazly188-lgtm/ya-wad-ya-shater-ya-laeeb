import express from 'express';
import { requireRole, encryptSecret, decryptSecret, maskSecret } from '../auth.mjs';
import { uid } from '../db.mjs';
import { testProviderConnection } from '../../../ai_services/provider_interface.mjs';

function sanitizeProviderRow(row) {
  const plain = decryptSecret(row.api_key_encrypted);
  return {
    id: row.id,
    provider: row.provider,
    display_name: row.display_name,
    enabled: Boolean(row.enabled),
    is_active: Boolean(row.is_active),
    has_api_key: Boolean(plain),
    api_key_masked: plain ? maskSecret(plain) : '',
    base_url: row.base_url || '',
    model_name: row.model_name || '',
    daily_request_limit: row.daily_request_limit,
    requests_today: row.requests_today,
    last_test_status: row.last_test_status,
    last_test_message: row.last_test_message,
    last_tested_at: row.last_tested_at,
    updated_at: row.updated_at,
  };
}

export function createAdminAiRouter(db, requireAuth) {
  const router = express.Router();

  // Safe status endpoint for any authenticated user (never returns keys!)
  router.get('/status', requireAuth, (_req, res) => {
    const active = db.prepare('SELECT provider, display_name, model_name, enabled FROM ai_provider_settings WHERE is_active = 1 LIMIT 1').get();
    return res.json({
      active_provider: active?.provider || 'mock',
      display_name: active?.display_name || 'وضع التطوير المحلي (Development Mock)',
      model_name: active?.model_name || 'local-structured-v1',
      is_mock: !active || active.provider === 'mock',
    });
  });

  // Admin: list all AI providers (keys masked, never exposed raw)
  router.get('/providers', requireAuth, requireRole('admin'), (_req, res) => {
    const rows = db.prepare('SELECT * FROM ai_provider_settings ORDER BY provider ASC').all();
    return res.json({ providers: rows.map(sanitizeProviderRow) });
  });

  // Admin: update provider settings (API key encrypted at rest via AES-256-GCM)
  router.put('/providers/:provider', requireAuth, requireRole('admin'), (req, res) => {
    const { provider } = req.params;
    const row = db.prepare('SELECT * FROM ai_provider_settings WHERE provider = ?').get(provider);
    if (!row) {
      return res.status(404).json({ error: 'مزود الذكاء الاصطناعي المطلوب غير موجود.' });
    }

    const body = req.body || {};
    const enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : row.enabled;
    const isActive = body.is_active !== undefined ? (body.is_active ? 1 : 0) : row.is_active;
    const baseUrl = body.base_url !== undefined ? String(body.base_url).trim() : row.base_url;
    const modelName = body.model_name !== undefined ? String(body.model_name).trim() : row.model_name;
    const dailyLimit =
      body.daily_request_limit !== undefined
        ? Math.max(1, Math.min(100000, Number(body.daily_request_limit)))
        : row.daily_request_limit;

    let encryptedKey = row.api_key_encrypted;
    if (body.clear_api_key) {
      encryptedKey = '';
    } else if (typeof body.api_key === 'string' && body.api_key.trim().length > 0) {
      encryptedKey = encryptSecret(body.api_key.trim());
    }

    if (isActive) {
      db.prepare('UPDATE ai_provider_settings SET is_active = 0').run();
    }

    db.prepare(
      `UPDATE ai_provider_settings SET
        enabled = ?,
        is_active = ?,
        api_key_encrypted = ?,
        base_url = ?,
        model_name = ?,
        daily_request_limit = ?,
        updated_at = datetime('now')
       WHERE provider = ?`
    ).run(enabled, isActive, encryptedKey, baseUrl, modelName, dailyLimit, provider);

    // Ensure at least mock stays active if user disabled everything
    const anyActive = db.prepare('SELECT id FROM ai_provider_settings WHERE is_active = 1 LIMIT 1').get();
    if (!anyActive) {
      db.prepare("UPDATE ai_provider_settings SET is_active = 1, enabled = 1 WHERE provider = 'mock'").run();
    }

    const updated = db.prepare('SELECT * FROM ai_provider_settings WHERE provider = ?').get(provider);
    return res.json({
      message: `تم حفظ إعدادات «${updated.display_name}» بنجاح.`,
      provider: sanitizeProviderRow(updated),
    });
  });

  // Admin: real connection test
  router.post('/providers/:provider/test', requireAuth, requireRole('admin'), async (req, res) => {
    const { provider } = req.params;
    const row = db.prepare('SELECT * FROM ai_provider_settings WHERE provider = ?').get(provider);
    if (!row) {
      return res.status(404).json({ error: 'مزود الذكاء الاصطناعي غير موجود.' });
    }

    const start = Date.now();
    const overrideKey = typeof req.body?.api_key === 'string' && req.body.api_key.trim() ? req.body.api_key.trim() : null;
    const apiKey = overrideKey || decryptSecret(row.api_key_encrypted);
    const base_url = req.body?.base_url || row.base_url;
    const model_name = req.body?.model_name || row.model_name;

    const result = await testProviderConnection({ provider, apiKey, base_url, model_name });
    const statusLabel = result.ok ? 'ok' : 'error';

    db.prepare(
      `UPDATE ai_provider_settings
       SET last_test_status = ?, last_test_message = ?, last_tested_at = datetime('now')
       WHERE provider = ?`
    ).run(statusLabel, result.message_ar, provider);

    db.prepare(
      `INSERT INTO ai_request_logs (id, provider, feature, status, latency_ms, error_message_ar)
       VALUES (?, ?, 'connection_test', ?, ?, ?)`
    ).run(uid(), provider, result.ok ? 'success' : 'error', Date.now() - start, result.ok ? '' : result.message_ar);

    const updated = db.prepare('SELECT * FROM ai_provider_settings WHERE provider = ?').get(provider);
    return res.status(result.ok ? 200 : 400).json({
      ok: result.ok,
      message_ar: result.message_ar,
      models: result.models || undefined,
      provider: sanitizeProviderRow(updated),
    });
  });

  // Admin: sanitized request log history (no prompts, no keys, no student PII)
  router.get('/logs', requireAuth, requireRole('admin'), (_req, res) => {
    const logs = db
      .prepare('SELECT id, provider, feature, status, latency_ms, error_message_ar, created_at FROM ai_request_logs ORDER BY created_at DESC LIMIT 50')
      .all();
    return res.json({ logs });
  });

  return router;
}
