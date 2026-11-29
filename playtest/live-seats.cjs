// Two seats held open for a person (or an agent) to play by hand, at normal
// speed, with the clocks running. Nothing here decides anything: it only
// clicks what it is told to click and shows what each seat can see. Every
// command is written to a timeline, and each seat's screen is recorded.
//
//   npm run build && PORT=8790 npm start
//   BASE=http://localhost:8790 OUT=playtest/out-live node playtest/live-seats.cjs &
//   curl -s localhost:9123 -d '{"do":"read","seat":"ana"}'
//
// Commands (JSON, POST to the control port):
//   {"do":"read","seat":S}                   the words on S's screen, as S would read them
//   {"do":"shot","seat":S,"name":"x"}        a picture of S's whole screen
//   {"do":"watch","seat":S,"frames":6,"everyMs":900,"name":"x"}
//                                            one sheet of pictures of S's TV, taken as the match plays
//   {"do":"click","seat":S,"button":"Kick off"}    or "testid" / "css" instead of "button"
//   {"do":"select","seat":S,"label":"Training","option":"recovery"}
//   {"do":"note","seat":S,"text":"..."}      something the player thought, kept in the timeline
//   {"do":"end"}                             close the seats, finish the recordings, write the timeline
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://localhost:5173';
const OUT = path.resolve(process.env.OUT || path.join(__dirname, 'out-live'));
const PORT = Number(process.env.CONTROL_PORT || 9123);
const NAMES = (process.env.SEATS || 'Ana,Ben').split(',');
const started = Date.now();
const at = () => { const s = Math.floor((Date.now() - started) / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const timeline = [];
const log = (seat, what) => { timeline.push({ at: at(), seat, what }); console.log(at(), seat ?? '-', what); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const seats = {};
  let code = '';
  for (const name of NAMES) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: path.join(OUT, 'video'), size: { width: 1280, height: 720 } } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => log(name, `BROWSER ERROR ${e.message}`));
    await page.goto(code ? `${BASE}/?room=${code}` : BASE);
    await page.getByPlaceholder('e.g. Sam').fill(name);
    await page.getByRole('button', { name: code ? `Join room ${code}` : 'Create room' }).click();
    await page.getByTestId('phase').waitFor();
    code ||= new URL(page.url()).searchParams.get('room');
    seats[name.toLowerCase()] = { name, ctx, page };
  }
  const sheet = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
  const meta = await Object.values(seats)[0].page.evaluate(() => window.__fc.getState().room.meta);
  log(null, `RUN ${code}-${started} | ${meta.scenario} v${meta.scenarioVersion} | save ${meta.saveVersion} | engine ${meta.engine} | seeds ${meta.seeds.tuesday}/${meta.seeds.saturday} | spell ${meta.spellSec}s, deadline ${meta.deadlineSec}s, club day ${meta.daySec}s`);

  const run = async (c) => {
    const seat = c.seat ? seats[String(c.seat).toLowerCase()] : null;
    const page = seat?.page;
    switch (c.do) {
      case 'read': {
        const text = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n'));
        return { text };
      }
      case 'shot': {
        const file = path.join(OUT, `${c.name}.png`);
        await page.screenshot({ path: file });
        log(seat.name, `looked at the screen (${c.name}.png)`);
        return { file };
      }
      case 'watch': {
        const tiles = [];
        const tv = page.locator('.tv');
        for (let i = 0; i < (c.frames ?? 6); i++) {
          const clock = await page.getByTestId('clock').innerText().catch(() => '');
          const score = await page.getByTestId('score').innerText().catch(() => '');
          tiles.push({ clock, score, b64: (await tv.screenshot()).toString('base64') });
          if (i < (c.frames ?? 6) - 1) await page.waitForTimeout(c.everyMs ?? 900);
        }
        await sheet.setViewportSize({ width: 1200, height: 400 }); // the last sheet may have been taller
        await sheet.setContent(`<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(3,auto);gap:4px;font:14px monospace;color:#fff">${tiles.map((t) => `<div><div style="padding:2px 4px">${t.clock}  ${t.score}</div><img src="data:image/png;base64,${t.b64}" style="display:block;width:560px"></div>`).join('')}</body>`);
        await sheet.waitForTimeout(150);
        const box = await sheet.locator('body').boundingBox();
        await sheet.setViewportSize({ width: Math.ceil(box.width), height: Math.ceil(box.height) });
        const file = path.join(OUT, `${c.name}.png`);
        await sheet.screenshot({ path: file, fullPage: true });
        const moments = await page.evaluate(() => window.__fc.getState().room.moments.map((m) => `${m.clock} ${m.text}`));
        log(seat.name, `watched the match from ${tiles[0].clock} to ${tiles[tiles.length - 1].clock} (${c.name}.png)`);
        return { file, from: tiles[0].clock, to: tiles[tiles.length - 1].clock, score: tiles[tiles.length - 1].score, momentsBesideTheTv: moments };
      }
      case 'click': {
        const target = c.button ? page.getByRole('button', { name: c.button, exact: c.exact !== false }) : c.testid ? page.getByTestId(c.testid) : page.locator(c.css);
        await target.first().click({ timeout: 8000 });
        log(seat.name, `clicked "${c.button ?? c.testid ?? c.css}"`);
        return { ok: true };
      }
      case 'select': {
        await page.getByLabel(c.label).selectOption(c.option.includes('+') ? { label: c.option } : c.option);
        log(seat.name, `chose ${c.label}: ${c.option}`);
        return { ok: true };
      }
      case 'note':
        log(seat?.name ?? null, c.text);
        return { ok: true };
      case 'end': {
        const first = Object.values(seats)[0];
        const room = await first.page.evaluate(() => window.__fc.getState().room);
        log(null, `RESULTS ${room.meta.results.join(' | ')}`);
        const videos = {};
        for (const s of Object.values(seats)) {
          const video = s.page.video();
          await s.ctx.close();
          const to = path.join(OUT, `${s.name.toLowerCase()}.webm`);
          await video.saveAs(to).catch(() => {});
          videos[s.name] = to;
        }
        fs.writeFileSync(path.join(OUT, 'timeline.json'), JSON.stringify({ code, started, meta: room.meta, week: room.week, decisions: room.decisions, timeline }, null, 2));
        setTimeout(async () => { await browser.close(); process.exit(0); }, 300);
        return { videos, timeline: path.join(OUT, 'timeline.json') };
      }
      default:
        throw new Error(`unknown command ${c.do}`);
    }
  };

  // One command at a time, in the order they arrive.
  let queue = Promise.resolve();
  http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      queue = queue.then(async () => {
        try {
          const out = await run(JSON.parse(body));
          res.end(JSON.stringify({ at: at(), ...out }));
        } catch (e) {
          res.end(JSON.stringify({ at: at(), error: String(e.message ?? e).split('\n')[0] }));
        }
      });
    });
  }).listen(PORT, () => console.log(`READY ${code} on :${PORT}`));
})().catch((e) => {
  console.error('FAILED', e);
  process.exit(1);
});
