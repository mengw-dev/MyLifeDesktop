import { defineConfig } from 'vite';
import fs from 'node:fs';
import vue from '@vitejs/plugin-vue';
export default defineConfig({
  root: fs.realpathSync.native(process.cwd()),
  resolve: { alias: { '@': fs.realpathSync.native('reader') } },
  base: './',
  plugins: [vue()],
  build: {
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/element-plus/') || id.includes('/@element-plus/')) return 'controls';
        },
      },
    },
  },
});
