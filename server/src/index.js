import express from 'express';
import { pathToFileURL } from 'node:url';

export const PORT = 4317;
const HOST = '127.0.0.1';

export function createApp() {
  const app = express();
  app.use(express.json());
  app.get('/api/health', (_req, res) => res.json({ ok: true, name: 'dramacut-server' }));
  return app;
}

// Chỉ listen khi chạy trực tiếp, để test import createApp() không chiếm cổng
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, HOST, () => console.log(`DramaCut server: http://${HOST}:${PORT}`));
}
