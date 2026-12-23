import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// Cổng đổi được qua biến môi trường để e2e chạy cặp server riêng, không đụng bản dev đang mở
const apiPort = Number(process.env.DRAMACUT_PORT) || 4317;
const webPort = Number(process.env.DRAMACUT_WEB_PORT) || 5173;

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  server: {
    host: '127.0.0.1',
    port: webPort,
    strictPort: true,
    proxy: {
      '/hook-ai': `http://127.0.0.1:${apiPort}`,
      // Hook AI chỉ nhận request có Origin trùng Host, nên giữ nguyên Host của trang đang mở
      '/api/hook-ai': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false },
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
  build: { outDir: '../dist/web', emptyOutDir: true },
});
