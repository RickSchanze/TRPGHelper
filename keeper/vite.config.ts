import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  base: '/keeper/',
  plugins: [vue()],
  server: {
    port: 5175,
    strictPort: true,
    hmr: { clientPort: 5175 },
    proxy: { '/api': 'http://localhost:5080' },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          editor: ['@tiptap/vue-3', '@tiptap/starter-kit'],
          graph: ['@vue-flow/core'],
          archive: ['jszip'],
        },
      },
    },
  },
})
