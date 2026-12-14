import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

fs.rmSync('./dist', { recursive: true, force: true });
fs.mkdirSync('./dist', { recursive: true });
fs.copyFileSync(
  './framework/mock-server/mockServiceWorker.js',
  './dist/mockServiceWorker.js',
);

await Promise.all([
  build({
    entryPoints: ['./framework/server/index.ts'],
    outfile: './dist/server.js',
    bundle: true,
    minify: true,
    platform: 'node',
  }),
  build({
    entryPoints: ['./framework/client/index.tsx'],
    outfile: './dist/client.js',
    bundle: true,
    minify: true,
    platform: 'browser',
  }),
]);
