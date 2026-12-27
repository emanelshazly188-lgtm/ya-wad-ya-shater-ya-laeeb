import { createApp } from './app.mjs';

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || '0.0.0.0';
const { app, db } = createApp({
  dbPath: process.env.DATABASE_PATH,
  uploadDir: process.env.UPLOAD_DIR,
});

const server = app.listen(PORT, HOST, () => {
  console.log(`============================================================`);
  console.log(`  يا واد يا شاطر يا لعيب — Backend API Server Running`);
  console.log(`  URL: http://${HOST}:${PORT}`);
  console.log(`  Health: http://${HOST}:${PORT}/api/health`);
  console.log(`============================================================`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
