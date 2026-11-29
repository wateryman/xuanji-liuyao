import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    // 本地开发：/api 转发到解卦后端（server/index.mjs，默认 9000 端口）
    proxy: { '/api': 'http://127.0.0.1:9000' },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          lunar: ['lunar-javascript'],
        },
      },
    },
  },
});
