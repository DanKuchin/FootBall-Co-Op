// Run after stopping and starting the server: come back to a finished room
// with a seat a playtest left behind, and check the week is as it was left.
//
//   BASE=http://localhost:8787 OUT=playtest/out-two node playtest/after-restart.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://localhost:5173';
const OUT = path.resolve(process.env.OUT || path.join(__dirname, 'out-two'));

(async () => {
  const left = JSON.parse(fs.readFileSync(path.join(OUT, 'save.json'), 'utf8'));
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  await page.goto(BASE);
  await page.evaluate(([code, seat]) => localStorage.setItem(`fc.seat.${code}`, JSON.stringify(seat)), [left.code, left.seat]);
  await page.goto(`${BASE}/?room=${left.code}`);
  await page.getByTestId('week').waitFor({ timeout: 30000 });
  const r = await page.evaluate(() => window.__fc.getState().room);
  const now = { results: r.meta.results, week: r.week, decisions: r.decisions.map((d) => d.label), promise: r.promises[0] && r.promises[0].status, cashK: r.finance.cashK };
  const same = Object.keys(now).filter((k) => JSON.stringify(now[k]) !== JSON.stringify(left[k]));
  console.log(`RESTART ${left.runId} | engine ${r.meta.engine}, save ${r.meta.saveVersion} | ${same.length ? `DIFFERENT: ${same.join(', ')}` : 'same results, week, decisions, promise and money after a server restart'}`);
  const v = r.standing && r.standing.verdict;
  if (v) {
    console.log(`VERDICT ${left.runId} | ${v.headline} | supporters ${r.standing.supporters.trust} of 100`);
    for (const j of v.judges) console.log(`      ${j.ok ? 'satisfied' : 'not satisfied'}: ${j.who}: ${j.text}`);
  }
  await page.screenshot({ path: path.join(OUT, '07-after-restart-verdict.png') });
  await browser.close();
  process.exit(same.length ? 1 : 0);
})().catch((e) => {
  console.error('RESTART CHECK FAILED', e);
  process.exit(1);
});
