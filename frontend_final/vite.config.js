import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// All /api calls are proxied to the existing FastAPI backend, so no CORS setup is needed.
const proxy = { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true } };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
});
