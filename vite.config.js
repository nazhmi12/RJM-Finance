import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In production /api/* runs as Vercel functions. During `npm run dev` this serves the
// public price endpoint too, so the Bursa page works without `vercel dev`.
function localPriceApi() {
  return {
    name: 'local-harga-ayam-api',
    configureServer(server) {
      server.middlewares.use('/api/harga-ayam', async (req, res) => {
        const { default: handler } = await server.ssrLoadModule('/api/harga-ayam.js');
        req.url = `/api/harga-ayam${req.url === '/' ? '' : req.url}`;
        await handler(req, res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localPriceApi()],
});
