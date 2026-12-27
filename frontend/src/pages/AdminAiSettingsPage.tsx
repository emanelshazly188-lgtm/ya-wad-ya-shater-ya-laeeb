import { useEffect, useState, useCallback } from 'react';
import { Cpu, CheckCircle2, XCircle, RefreshCw, Shield, Save } from 'lucide-react';
import { apiRequest } from '../api/client';

export function AdminAiSettingsPage() {
  const [providers, setProviders] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [busyProv, setBusyProv] = useState('');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, lRes] = await Promise.all([
        apiRequest<{ providers: any[] }>('/api/admin/ai/providers'),
        apiRequest<{ logs: any[] }>('/api/admin/ai/logs'),
      ]);
      setProviders(pRes.providers || []);
      setLogs(lRes.logs || []);
      const initDrafts: Record<string, any> = {};
      (pRes.providers || []).forEach((p) => {
        initDrafts[p.provider] = {
          enabled: p.enabled,
          is_active: p.is_active,
          base_url: p.base_url,
          model_name: p.model_name,
          daily_request_limit: p.daily_request_limit,
          api_key: '',
        };
      });
      setDrafts(initDrafts);
    } catch (e: any) {
      setBanner({ type: 'err', text: e.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function saveProvider(provider: string) {
    setBusyProv(provider);
    setBanner(null);
    try {
      const d = drafts[provider];
      const res = await apiRequest<any>(`/api/admin/ai/providers/${provider}`, {
        method: 'PUT',
        body: {
          enabled: d.enabled,
          is_active: d.is_active,
          base_url: d.base_url,
          model_name: d.model_name,
          daily_request_limit: Number(d.daily_request_limit),
          api_key: d.api_key || undefined,
        },
      });
      setBanner({ type: 'ok', text: res.message });
      await loadAll();
    } catch (e: any) {
      setBanner({ type: 'err', text: e.message });
    } finally {
      setBusyProv('');
    }
  }

  async function testProvider(provider: string) {
    setBusyProv(`test-${provider}`);
    setBanner(null);
    try {
      const d = drafts[provider];
      const res = await apiRequest<any>(`/api/admin/ai/providers/${provider}/test`, {
        method: 'POST',
        body: {
          base_url: d.base_url,
          model_name: d.model_name,
          api_key: d.api_key || undefined,
        },
      });
      setBanner({ type: res.ok ? 'ok' : 'err', text: res.message_ar });
      await loadAll();
    } catch (e: any) {
      setBanner({ type: 'err', text: e.message });
      await loadAll();
    } finally {
      setBusyProv('');
    }
  }

  return (
    <main className="app-container" style={{ paddingBottom: '5rem' }}>
      <section className="card card-gold" style={{ marginBottom: '1.15rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="badge badge-gold">
              <Cpu size={14} /> إدارة مزودي الذكاء الاصطناعي المركزيين
            </span>
            <h1 style={{ margin: '0.35rem 0 0.25rem' }}>إعدادات الذكاء الاصطناعي</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              المنصة تعمل مجانًا أولًا بدون أي API Key. من هنا يمكن للمشرف ربط Ollama المحلي أو Gemini أو OpenAI،
              وتُشفّر المفاتيح على الخادم ولا تُرسَل أبدًا للواجهة أو حسابات الطلاب.
            </p>
          </div>
          <span className="badge badge-green">
            <Shield size={14} /> AES-256-GCM Server Vault
          </span>
        </div>
      </section>

      {banner && (
        <div
          className={`badge ${banner.type === 'ok' ? 'badge-green' : 'badge-danger'}`}
          style={{ display: 'block', padding: 12, borderRadius: 10, marginBottom: 14 }}
        >
          {banner.text}
        </div>
      )}

      {loading ? (
        <div className="card">جاري تحميل إعدادات المزودين...</div>
      ) : (
        <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
          {providers.map((p) => {
            const d = drafts[p.provider] || {};
            const needsKey = p.provider === 'gemini' || p.provider === 'openai';
            return (
              <section
                key={p.provider}
                className="card"
                style={{ borderColor: p.is_active ? 'var(--accent-primary)' : 'var(--border-subtle)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <div>
                    <h3 style={{ margin: 0 }}>{p.display_name}</h3>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      الاستهلاك اليومي: {p.requests_today} / {p.daily_request_limit} طلب
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {p.is_active && <span className="badge badge-gold">المزود النشط</span>}
                    <span className={`badge ${p.last_test_status === 'ok' ? 'badge-green' : p.last_test_status === 'error' ? 'badge-danger' : 'badge-warn'}`}>
                      {p.last_test_status === 'ok' ? 'متصل' : p.last_test_status === 'error' ? 'خطأ اتصال' : 'لم يُختبَر'}
                    </span>
                  </div>
                </div>

                {p.last_test_message && (
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 0 }}>{p.last_test_message}</p>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {p.provider !== 'mock' && (
                    <>
                      <div className="grid-2">
                        <div>
                          <label className="label">اسم النموذج (Model)</label>
                          <input
                            className="input"
                            dir="ltr"
                            value={d.model_name || ''}
                            onChange={(e) => setDrafts({ ...drafts, [p.provider]: { ...d, model_name: e.target.value } })}
                          />
                        </div>
                        <div>
                          <label className="label">الحد اليومي للطلبات</label>
                          <input
                            type="number"
                            className="input"
                            dir="ltr"
                            value={d.daily_request_limit || 200}
                            onChange={(e) =>
                              setDrafts({ ...drafts, [p.provider]: { ...d, daily_request_limit: e.target.value } })
                            }
                          />
                        </div>
                      </div>

                      {(p.provider === 'ollama' || p.provider === 'openai') && (
                        <div>
                          <label className="label">عنوان الخادم (Base URL)</label>
                          <input
                            className="input"
                            dir="ltr"
                            value={d.base_url || ''}
                            onChange={(e) => setDrafts({ ...drafts, [p.provider]: { ...d, base_url: e.target.value } })}
                          />
                        </div>
                      )}

                      {needsKey && (
                        <div>
                          <label className="label">
                            مفتاح الـ API {p.has_api_key ? `(محفوظ ومشفّر: ${p.api_key_masked})` : '(غير مضبوط)'}
                          </label>
                          <input
                            type="password"
                            className="input"
                            dir="ltr"
                            placeholder="أدخل مفتاحًا جديدًا لتحديثه (لن يظهر للطلاب أبدًا)"
                            value={d.api_key || ''}
                            onChange={(e) => setDrafts({ ...drafts, [p.provider]: { ...d, api_key: e.target.value } })}
                          />
                        </div>
                      )}
                    </>
                  )}

                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.88rem' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(d.enabled)}
                        onChange={(e) => setDrafts({ ...drafts, [p.provider]: { ...d, enabled: e.target.checked } })}
                      />
                      تفعيل المزود
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.88rem' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(d.is_active)}
                        onChange={(e) => setDrafts({ ...drafts, [p.provider]: { ...d, is_active: e.target.checked, enabled: e.target.checked ? true : d.enabled } })}
                      />
                      تعيين كمزود افتراضي للمنصة
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyProv === p.provider}
                      onClick={() => saveProvider(p.provider)}
                    >
                      <Save size={14} /> {busyProv === p.provider ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyProv === `test-${p.provider}`}
                      onClick={() => testProvider(p.provider)}
                    >
                      <RefreshCw size={14} /> {busyProv === `test-${p.provider}` ? 'جاري الاختبار...' : 'اختبار الاتصال'}
                    </button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Sanitized Request History (Zero sensitive content!) */}
      <section className="card">
        <h2 style={{ marginTop: 0 }}>سجل طلبات الذكاء الاصطناعي (خالٍ من البيانات الحساسة أو المفاتيح)</h2>
        {logs.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>لا توجد طلبات مسجلة بعد.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'start' }}>
                  <th style={{ padding: 8 }}>المزود</th>
                  <th style={{ padding: 8 }}>الوظيفة</th>
                  <th style={{ padding: 8 }}>الحالة</th>
                  <th style={{ padding: 8 }}>الزمن</th>
                  <th style={{ padding: 8 }}>ملاحظة</th>
                  <th style={{ padding: 8 }}>الوقت</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: 8, fontWeight: 700 }}>{log.provider}</td>
                    <td style={{ padding: 8 }}>{log.feature}</td>
                    <td style={{ padding: 8 }}>
                      <span className={`badge ${log.status === 'success' ? 'badge-green' : log.status === 'fallback' ? 'badge-warn' : 'badge-danger'}`}>
                        {log.status === 'success' ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                        {log.status}
                      </span>
                    </td>
                    <td style={{ padding: 8 }}>{log.latency_ms} ms</td>
                    <td style={{ padding: 8, color: 'var(--text-secondary)' }}>{log.error_message_ar || '—'}</td>
                    <td style={{ padding: 8, color: 'var(--text-muted)' }} dir="ltr">{log.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
