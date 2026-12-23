import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import {
  handleImageProxy,
  handleInnerTubeProxy,
  handleStreamProxy,
  handleTranslateProxy,
} from './server/ytmProxy';

async function readNodeBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

async function nodeToWebRequest(req: IncomingMessage): Promise<Request> {
  const host = req.headers.host || '127.0.0.1:5173';
  const fullUrl = `http://${host}${req.url || '/'}`;
  const headers = new Headers();
  Object.entries(req.headers).forEach(([k, v]) => {
    if (Array.isArray(v)) v.forEach((item) => headers.append(k, item));
    else if (v !== undefined) headers.set(k, v);
  });

  const method = (req.method || 'GET').toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const bodyBuf = hasBody ? await readNodeBody(req) : undefined;

  return new Request(fullUrl, {
    method,
    headers,
    body: bodyBuf && bodyBuf.length > 0 ? new Uint8Array(bodyBuf) : undefined,
  });
}

async function writeWebResponse(res: ServerResponse, webRes: Response): Promise<void> {
  res.statusCode = webRes.status;
  webRes.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  if (!webRes.body) {
    res.end();
    return;
  }
  const nodeStream = Readable.fromWeb(
    webRes.body as unknown as import('node:stream/web').ReadableStream<Uint8Array>
  );
  nodeStream.on('error', () => {
    if (!res.writableEnded) res.end();
  });
  res.on('close', () => {
    if (!nodeStream.destroyed) nodeStream.destroy();
  });
  nodeStream.pipe(res);
}

function linLocalApiPlugin(): Plugin {
  const middleware = async (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void
  ) => {
    const reqUrl = req.url || '';
    if (!reqUrl.startsWith('/api/')) {
      next();
      return;
    }

    try {
      const webReq = await nodeToWebRequest(req);
      let webRes: Response | null = null;
      if (reqUrl.startsWith('/api/innertube')) {
        webRes = await handleInnerTubeProxy(webReq);
      } else if (reqUrl.startsWith('/api/stream')) {
        webRes = await handleStreamProxy(webReq);
      } else if (reqUrl.startsWith('/api/image')) {
        webRes = await handleImageProxy(webReq);
      } else if (reqUrl.startsWith('/api/translate')) {
        webRes = await handleTranslateProxy(webReq);
      }
      if (!webRes) {
        next();
        return;
      }
      await writeWebResponse(res, webRes);
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'proxy failure' }));
    }
  };

  return {
    name: 'lin-local-api-proxy',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), linLocalApiPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
