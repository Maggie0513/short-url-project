import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '^/[A-Za-z0-9_-]{8}$': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '^/[A-Za-z0-9_-]{8}/unlock$': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  plugins: [
    vue(),
    tailwindcss(),
  ],
})
