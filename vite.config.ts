
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,

    proxy: {
      '/api/local-ai': {
        target: 'http://127.0.0.1:11435',
        changeOrigin: true,

        rewrite: (path) =>
          path.replace(/^\/api\/local-ai/, ''),
      },
    },
  },
})
