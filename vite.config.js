import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// In development the API runs on port 5000. Forwarding /api through Vite keeps the app and the API on one origin,
// so the refresh cookie and login work without any CORS or cookie configuration.
// Set API_TARGET only if the backend runs somewhere other than http://localhost:5000.
const proxy = { '/api': { target: process.env.API_TARGET || 'http://localhost:5000' } };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: '0.0.0.0', port: 3000, allowedHosts: true, proxy },
  preview: { host: '0.0.0.0', port: 3000, proxy },
});
