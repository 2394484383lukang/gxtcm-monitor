import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4100',
        timeout: 30000,
      },
    },
  },
  build: {
    outDir: '../public',
    emptyOutDir: true,
  }
})
