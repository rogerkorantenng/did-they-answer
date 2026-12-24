import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// In development the reading route runs inside Vite, through the same handler as in production.
const readingRoute = {
  name: 'reading-route',
  configureServer(server: any) {
    server.middlewares.use('/api/read', async (req: any, res: any) => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c);
      const { POST } = await server.ssrLoadModule('/api/read.js');
      const reply: Response = await POST(new Request('http://localhost/api/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: Buffer.concat(chunks) }));
      res.statusCode = reply.status;
      reply.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(await reply.text());
    });
  },
};

export default defineConfig({ plugins: [preact(), readingRoute] });
