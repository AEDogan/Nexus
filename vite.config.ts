import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'esnext',
    cssMinify: true,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
        }
      }
    }
  },
  // @ts-ignore
  test: {
    environment: 'jsdom',
    globals: true,
    // work/ (yedekler, test çıktıları) ve canlı Electron testleri birim testine girmez
    exclude: ['**/node_modules/**', 'work/**', 'release/**', 'dist/**', 'tests/e2e/**'],
  },
})
