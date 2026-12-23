import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { IncomingMessage, ServerResponse } from 'node:http';

/** Runs the Vercel functions in /api during `vite dev` and `vite preview`, so local behaviour matches production. */
function apiRoutes(): Plugin {
  const routes = new Set(['advisor', 'nav', 'config']);
  const attach = (server: { middlewares: { use: Function }; ssrLoadModule?: (p: string) => Promise<any> }) => {
    server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
      const url = new URL(req.url ?? '/', 'http://local');
      const name = url.pathname.startsWith('/api/') ? url.pathname.slice(5) : '';
      if (!routes.has(name)) return next();
      try {
        const mod = server.ssrLoadModule ? await server.ssrLoadModule(`/api/${name}.ts`) : await import(`./api/${name}.ts`);
        const handler = mod[req.method ?? 'GET'];
        if (!handler) {
          res.statusCode = 405;
          return res.end();
        }
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const c of req) {
          size += (c as Buffer).length;
          if (size > 100_000) {
            res.statusCode = 413;
            return res.end();
          }
          chunks.push(c as Buffer);
        }
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
        const response: Response = await handler(
          new Request(url, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined }),
        );
        res.statusCode = response.status;
        response.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(Buffer.from(await response.arrayBuffer()));
      } catch (err) {
        console.error(err);
        res.statusCode = 500;
        res.end(JSON.stringify({ error: 'Internal error' }));
      }
    });
  };
  return { name: 'shana-api', configureServer: attach, configurePreviewServer: attach };
}

export default defineConfig(({ mode }) => {
  // Server-only secrets (no VITE_ prefix) are exposed to the local API handlers, never to the browser bundle.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''), { ...process.env });
  return {
    plugins: [react(), tailwindcss(), apiRoutes()],
    server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
    preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
    test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
  };
});
