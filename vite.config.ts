import { fileURLToPath, URL } from 'node:url';
import type { IncomingMessage } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

const LOCAL_API_ROUTES: Record<string, string> = {
  '/api/health': '/api/health.ts',
  '/api/screen': '/api/screen.ts',
  '/api/screen-batch': '/api/screen-batch.ts',
};

async function readRequestBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

function localVercelApiPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      }

      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || '').split('?')[0];
        const modulePath = LOCAL_API_ROUTES[pathname];
        if (!modulePath) return next();

        try {
          const mod = await server.ssrLoadModule(modulePath);
          const method = (req.method || 'GET').toUpperCase();
          const handler = mod[method];

          if (typeof handler !== 'function') {
            res.statusCode = 405;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: `Method ${method} not allowed.` }));
            return;
          }

          const origin = `http://${req.headers.host || 'localhost:5173'}`;
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (Array.isArray(value)) {
              for (const item of value) headers.append(key, item);
            } else if (value !== undefined) {
              headers.set(key, value);
            }
          }

          const hasBody = method !== 'GET' && method !== 'HEAD';
          const bodyBuffer = hasBody ? await readRequestBody(req) : undefined;
          const webRequest = new Request(`${origin}${req.url || pathname}`, {
            method,
            headers,
            body: bodyBuffer && bodyBuffer.length > 0 ? new Uint8Array(bodyBuffer) : undefined,
          });

          const webResponse: Response = await handler(webRequest);
          res.statusCode = webResponse.status;
          webResponse.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await webResponse.arrayBuffer()));
        } catch (err) {
          console.error(`[local-vercel-api] Error handling ${pathname}:`, err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Local API dev middleware error.' }));
        }
      });
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = command === 'serve' ? loadEnv(mode, process.cwd(), '') : {};
  return {
    plugins: [vue(), tailwindcss(), ...(command === 'serve' ? [localVercelApiPlugin(env)] : [])],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  };
});
