// Skyfall Isles — entry point.
//
//   node main.ts            → writes dossier.json, then serves game/ on http://localhost:8080
//   PORT=9000 node main.ts
//
// vendor/makefun-game.ts is the make.fun kit library, copied in unchanged. It is what builds the hand-in
// dossier, so this file hands it the same directory the scorer reads: game/ and screenshots/ at the repo
// root. The caps below are best-game-01's gate.json verbatim — passing them makes this fail wherever the
// scorer's own run would fail instead of quietly writing a dossier the gate then refuses.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import { startServer } from './serve.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

const dossierPath = join(ROOT, 'dossier.json');

try {
  const bytes = buildDossier(ROOT, CAPS);
  writeFileSync(dossierPath, bytes);
  console.log(`dossier.json: ${bytes.length.toLocaleString('en-US')} bytes`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier.json not written: ${err.message}${err.limit === null ? '' : ` (limit: ${err.limit})`}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

const port = Number(process.env.PORT ?? 8080);
const host = process.env.HOST ?? '127.0.0.1';

const server = startServer(port, host);

function shutdown(): void {
  server.close(() => process.exit(process.exitCode ?? 0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
