import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createApp } from './app';
import { SaveStore } from './store';
import { buildWorld } from './world';

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? '0.0.0.0';
const staticDir = fileURLToPath(new URL('../../client/dist', import.meta.url));
const dataDir = process.env.DATA_DIR ?? fileURLToPath(new URL('../../data', import.meta.url));

console.log('[server] the staff are preparing their reports…');
const started = Date.now();
const world = buildWorld();
const store = new SaveStore(join(dataDir, 'saves.db'));
console.log(`[server] reports ready in ${((Date.now() - started) / 1000).toFixed(1)} s; ${store.count()} save(s) on disk in ${dataDir}`);

// Voice goes browser to browser. A public STUN server lets two browsers on different networks find each
// other; it sees their addresses, never the audio. FC_ICE_SERVERS (JSON) replaces it, e.g. with your own TURN.
const ice = process.env.FC_ICE_SERVERS ? JSON.parse(process.env.FC_ICE_SERVERS) : [{ urls: 'stun:stun.l.google.com:19302' }];

// Saved weeks a new room can start from (scenario/demos/*.save.json).
const demoDir = fileURLToPath(new URL('../../scenario/demos', import.meta.url));
const demos: Record<string, unknown> = {};
if (existsSync(demoDir)) {
  for (const file of readdirSync(demoDir).filter((f) => f.endsWith('.save.json'))) demos[file.split('.')[0]!] = JSON.parse(readFileSync(join(demoDir, file), 'utf8'));
}

const app = createApp({ world, store, staticDir, ice, demos });
app.server.listen(port, host, () => {
  console.log(`[server] listening on http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void app.close().then(() => {
      store.close();
      process.exit(0);
    });
  });
}
