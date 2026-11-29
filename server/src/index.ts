import { fileURLToPath } from 'node:url';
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

const app = createApp({ world, store, staticDir });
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
