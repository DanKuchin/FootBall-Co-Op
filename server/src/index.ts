import { fileURLToPath } from 'node:url';
import { createApp } from './app';
import { loadPassage } from './scenario';

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? '0.0.0.0';
const staticDir = fileURLToPath(new URL('../../client/dist', import.meta.url));

const app = createApp({ passage: loadPassage(), staticDir });
app.server.listen(port, host, () => {
  console.log(`[server] listening on http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}
