// Skyfall Isles — local static server. No dependencies, no build step.
//   node serve.ts        → http://localhost:8080
//   PORT=9000 node serve.ts
// Serves only files inside game/, with the MIME types a browser needs for
// ES modules and JPEG screenshots to load from disk.

import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse, Server } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import type { Stats } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('./game', import.meta.url)));
const PORT = Number(process.env.PORT ?? 8080);
const HOST = process.env.HOST ?? '127.0.0.1';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};

function insideRoot(target: string): boolean {
  return target === ROOT || target.startsWith(ROOT + sep);
}

async function statOrNull(target: string): Promise<Stats | null> {
  try {
    return await stat(target);
  } catch {
    return null;
  }
}

async function findFile(pathname: string): Promise<string | null> {
  let relative: string;
  try {
    relative = decodeURIComponent(pathname).replace(/^\/+/, '');
  } catch {
    return null;
  }
  if (!relative) relative = 'index.html';

  let target = resolve(ROOT, normalize(relative));
  if (!insideRoot(target)) return null;

  const info = await statOrNull(target);
  if (info?.isDirectory()) {
    target = join(target, 'index.html');
    if (!insideRoot(target)) return null;
    const index = await statOrNull(target);
    return index?.isFile() ? target : null;
  }
  return info?.isFile() ? target : null;
}

function send(res: ServerResponse, status: number, body: string, type = 'text/plain; charset=utf-8'): void {
  const length = Buffer.byteLength(body);
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Length': length,
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Only GET and HEAD are supported.\n');
    return;
  }

  const url = new URL(req.url ?? '/', 'http://localhost');
  const file = await findFile(url.pathname);

  if (!file) {
    send(res, 404, `Not found: ${url.pathname}\nThe server only serves files inside game/.\n`);
    return;
  }

  const info = await statOrNull(file);
  if (!info) {
    send(res, 404, `Not found: ${url.pathname}\n`);
    return;
  }

  const type = MIME[extname(file).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': info.size,
    'Cache-Control': 'no-store',
  });

  if (method === 'HEAD') {
    res.end();
    return;
  }

  const stream = createReadStream(file);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

export function startServer(port = PORT, host = HOST): Server {
  const server = createServer((req, res) => {
    const started = Date.now();
    res.on('finish', () => {
      const ms = Date.now() - started;
      console.log(`${res.statusCode} ${req.method} ${req.url} ${ms}ms`);
    });
    handle(req, res).catch((err: unknown) => {
      console.error('request failed:', err);
      if (!res.headersSent) send(res, 500, 'Internal error\n');
      else res.destroy();
    });
  });

  server.listen(port, host, () => {
    console.log(`Skyfall Isles → http://localhost:${port}`);
    console.log(`serving ${ROOT}`);
    console.log('ctrl+c to stop');
  });

  return server;
}

// run straight from the command line: node serve.ts
const entry = process.argv[1];
if (entry && pathToFileURL(resolve(entry)).href === import.meta.url) {
  startServer();
}
