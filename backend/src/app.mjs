import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.mjs';
import { createAuthMiddleware } from './auth.mjs';
import { createAuthRouter } from './routes/auth.mjs';
import { createProfilesRouter } from './routes/profiles.mjs';
import { createClassroomsRouter } from './routes/classrooms.mjs';
import { createMaterialsRouter } from './routes/materials.mjs';
import { createNotebooksRouter } from './routes/notebooks.mjs';
import { createQuizzesRouter } from './routes/quizzes.mjs';
import { createAdminAiRouter } from './routes/admin_ai.mjs';
import { createCmsRouter } from './routes/cms.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

export function createApp({ dbPath, uploadDir } = {}) {
  const db = openDatabase(dbPath);
  const resolvedUploadDir = uploadDir || path.join(ROOT_DIR, 'backend', 'storage');
  const app = express();

  app.use(
    cors({
      origin: process.env.FRONTEND_ORIGIN ? [process.env.FRONTEND_ORIGIN, 'http://localhost:5173', 'http://localhost:4000'] : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));

  const requireAuth = createAuthMiddleware(db);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      platform: 'يا واد يا شاطر يا لعيب (Ya Wad Ya Shater Ya Laeeb)',
      phase: 'Phase 1 + Core MVP',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter(db, requireAuth));
  app.use('/api/profiles', createProfilesRouter(db, requireAuth));
  app.use('/api/classrooms', createClassroomsRouter(db, requireAuth));
  app.use('/api/materials', createMaterialsRouter(db, requireAuth, resolvedUploadDir));
  app.use('/api/notebooks', createNotebooksRouter(db, requireAuth));
  app.use('/api/quizzes', createQuizzesRouter(db, requireAuth));
  app.use('/api/cms', createCmsRouter(db, requireAuth, resolvedUploadDir));
  app.use('/api/admin/ai', createAdminAiRouter(db, requireAuth));
  // Safe authenticated AI status shortcut
  app.get('/api/ai/status', requireAuth, (_req, res) => {
    const active = db
      .prepare('SELECT provider, display_name, model_name FROM ai_provider_settings WHERE is_active = 1 LIMIT 1')
      .get();
    res.json({
      active_provider: active?.provider || 'mock',
      display_name: active?.display_name || 'وضع التطوير المحلي (Development Mock)',
      model_name: active?.model_name || 'local-structured-v1',
      is_mock: !active || active.provider === 'mock',
    });
  });

  // Serve built frontend if present (unified single-port mode)
  const distDir = path.join(ROOT_DIR, 'frontend', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    console.error('[Server Error]', err);
    res.status(500).json({ error: 'حدث خطأ غير متوقع في الخادم. يرجى المحاولة مجددًا.' });
  });

  return { app, db };
}
