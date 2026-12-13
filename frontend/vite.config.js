import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the browser talks only to Vite (one origin); Vite forwards API calls to the right service.
// In Docker, nginx.conf does the same job.
const to = (target) => ({ target, changeOrigin: true });

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api/auth': to('http://localhost:4001'),
      '/api/users': to('http://localhost:4001'),
      '/api/products': to('http://localhost:4002'),
      '/api/cart': to('http://localhost:4003'),
      '/api/orders': to('http://localhost:4003'),
      '/api/admin': to('http://localhost:4003'),
    },
  },
});
