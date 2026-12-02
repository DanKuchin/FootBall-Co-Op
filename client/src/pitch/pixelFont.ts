// A five-row pixel alphabet for labels drawn inside the pitch canvas, where web
// fonts would blur at the canvas's low native resolution. Latin, Cyrillic and
// Hebrew. Latin letters are three pixels wide; some Cyrillic and Hebrew letters
// need four or five. A few letters reach one row above the line (Hebrew lamed,
// the mark on Cyrillic Й) or one row below it (the Hebrew final forms and qof).

/** Rows top to bottom, '/' between rows. '^' starts a row above the line, '_' a row below it. */
const G: Record<string, string> = {
  // Latin
  A: '010/101/111/101/101', B: '110/101/110/101/110', C: '011/100/100/100/011', D: '110/101/101/101/110',
  E: '111/100/110/100/111', F: '111/100/110/100/100', G: '011/100/101/101/011', H: '101/101/111/101/101',
  I: '111/010/010/010/111', J: '001/001/001/101/010', K: '101/101/110/101/101', L: '100/100/100/100/111',
  M: '101/111/111/101/101', N: '110/101/101/101/101', O: '010/101/101/101/010', P: '110/101/110/100/100',
  Q: '010/101/101/111/011', R: '110/101/110/101/101', S: '011/100/010/001/110', T: '111/010/010/010/010',
  U: '101/101/101/101/111', V: '101/101/101/101/010', W: '101/101/111/111/101', X: '101/101/010/101/101',
  Y: '101/101/010/010/010', Z: '111/001/010/100/111',
  '0': '111/101/101/101/111', '1': '010/110/010/010/111', '2': '110/001/010/100/111', '3': '110/001/010/001/110',
  '4': '101/101/111/001/001', '5': '111/100/110/001/110', '6': '011/100/111/101/111', '7': '111/001/010/010/010',
  '8': '111/101/111/101/111', '9': '111/101/111/001/110',
  '!': '010/010/010/000/010', '-': '000/000/111/000/000', '>': '100/010/001/010/100', '<': '001/010/100/010/001',
  '.': '000/000/000/000/010', ':': '000/010/000/010/000', "'": '010/010/000/000/000', ' ': '000/000/000/000/000',
  ',': '00/00/00/01/10', '?': '110/001/010/000/010', '"': '101/101/000/000/000', '%': '101/001/010/100/101',
  '/': '001/001/010/100/100', '(': '01/10/10/10/01', ')': '10/01/01/01/10', '+': '000/010/111/010/000',

  // Cyrillic. The letters that look like Latin ones share their shapes.
  А: '010/101/111/101/101', Б: '111/100/110/101/110', В: '110/101/110/101/110', Г: '111/100/100/100/100',
  Д: '01110/01010/01010/11111/10001', Е: '111/100/110/100/111', Ж: '10101/10101/01110/10101/10101',
  З: '110/001/010/001/110', И: '1001/1001/1011/1101/1001', Й: '^0110/1001/1001/1011/1101/1001',
  К: '101/101/110/101/101', Л: '011/101/101/101/101', М: '10001/11011/10101/10001/10001',
  Н: '101/101/111/101/101', О: '010/101/101/101/010', П: '111/101/101/101/101', Р: '110/101/110/100/100',
  С: '011/100/100/100/011', Т: '111/010/010/010/010', У: '101/101/011/001/110', Ф: '00100/01110/10101/01110/00100',
  Х: '101/101/010/101/101', Ц: '1010/1010/1010/1111/0001', Ч: '101/101/011/001/001',
  Ш: '10101/10101/10101/10101/11111', Щ: '101010/101010/101010/111111/000001', Ъ: '1100/0100/0110/0101/0110',
  Ы: '10001/10001/11001/10101/11001', Ь: '100/100/110/101/110', Э: '110/001/011/001/110',
  Ю: '10010/10101/11101/10101/10010', Я: '011/101/011/101/101',

  // Hebrew.
  א: '1001/0101/0110/1010/1001', ב: '1110/0010/0010/0010/1111', ג: '011/001/001/011/101',
  ד: '1111/0010/0010/0010/0010', ה: '1111/0001/1001/1001/1001', ו: '11/01/01/01/01', ז: '111/010/010/010/010',
  ח: '1111/1001/1001/1001/1001', ט: '1011/1001/1001/1001/1111', י: '11/01/00/00/00',
  כ: '1110/0001/0001/0001/1110', ך: '1111/0001/0001/0001/0001/_0001', ל: '^1000/1111/0001/0010/0100/0100',
  מ: '1011/1101/1001/1001/1011', ם: '1111/1001/1001/1001/1111', נ: '011/001/001/001/111', ן: '11/01/01/01/01/_01',
  ס: '1111/1001/1001/1001/0110', ע: '1001/1001/0101/0011/1110', פ: '1111/1001/1101/0001/1111',
  ף: '1111/1001/1101/0001/0001/_0001', צ: '1001/0101/0010/0001/1111', ץ: '1001/0101/0011/0001/0001/_0001',
  ק: '1111/0001/1001/1010/1000/_1000', ר: '111/001/001/001/001', ש: '10101/10101/10101/10101/11111',
  ת: '1111/0101/0101/0101/1101',
};

interface Glyph {
  w: number;
  /** Lit cells as [column, row]; row -1 is above the line, row 5 below it. */
  cells: Array<[number, number]>;
}

const GLYPHS = new Map<string, Glyph>();
for (const [ch, spec] of Object.entries(G)) {
  const cells: Array<[number, number]> = [];
  let w = 0;
  let row = 0;
  for (const part of spec.split('/')) {
    const above = part.startsWith('^');
    const below = part.startsWith('_');
    const bits = above || below ? part.slice(1) : part;
    const y = above ? -1 : below ? 5 : row++;
    w = Math.max(w, bits.length);
    for (let x = 0; x < bits.length; x++) if (bits[x] === '1') cells.push([x, y]);
  }
  GLYPHS.set(ch, { w, cells });
}
const SPACE = GLYPHS.get(' ')!;

export const GLYPH_W = 3;
export const GLYPH_H = 5;

const HEBREW = /[א-ת]/;
const LTR = /[A-Za-z0-9Ѐ-ӿ]/;

/** What the alphabet can draw for this character: its capital, or a stand-in. */
function fold(ch: string): string {
  if (HEBREW.test(ch)) return ch;
  if (ch === 'ё' || ch === 'Ё') return 'Е';
  if (ch === '–' || ch === '—' || ch === '־') return '-';
  if (ch === '’' || ch === '‘' || ch === '׳') return "'";
  if (ch === '“' || ch === '”' || ch === '«' || ch === '»' || ch === '״') return '"';
  return ch.toUpperCase();
}

/**
 * The order to draw the characters in, left to right. Hebrew runs right to
 * left: the runs of a line swap places and each Hebrew run is reversed, while
 * numbers, scores and Latin or Cyrillic words inside it keep their own order.
 */
function visual(text: string): string[] {
  const chars = [...text].map(fold);
  if (!chars.some((c) => HEBREW.test(c))) return chars;
  // Split into runs: 'R' Hebrew, 'L' left-to-right words and numbers, 'N' everything between.
  const runs: Array<{ kind: 'R' | 'L' | 'N'; chars: string[] }> = [];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]!;
    let kind: 'R' | 'L' | 'N' = HEBREW.test(c) ? 'R' : LTR.test(c) ? 'L' : 'N';
    // Punctuation between two digits or letters of a left-to-right run stays inside it ("46:15", "2-1").
    if (kind === 'N' && c !== ' ' && runs.at(-1)?.kind === 'L' && i + 1 < chars.length && LTR.test(chars[i + 1]!)) kind = 'L';
    if (runs.at(-1)?.kind === kind) runs.at(-1)!.chars.push(c);
    else runs.push({ kind, chars: [c] });
  }
  const flip: Record<string, string> = { '(': ')', ')': '(', '<': '>', '>': '<' };
  const out: string[] = [];
  for (const run of runs.reverse()) {
    if (run.kind === 'L') out.push(...run.chars);
    else if (run.kind === 'R') out.push(...run.chars.reverse());
    else out.push(...run.chars.reverse().map((c) => flip[c] ?? c));
  }
  return out;
}

export function textWidth(text: string, scale = 1): number {
  let w = 0;
  let n = 0;
  for (const ch of text) {
    w += (GLYPHS.get(fold(ch)) ?? SPACE).w;
    n++;
  }
  return n ? (w + n - 1) * scale : 0;
}

/** Calls `plot` for every lit pixel block of `text`, top-left at (x, y). */
export function plotText(
  text: string,
  x: number,
  y: number,
  scale: number,
  plot: (px: number, py: number, size: number) => void,
): void {
  let cx = x;
  for (const ch of visual(text)) {
    const g = GLYPHS.get(ch) ?? SPACE;
    for (const [gx, gy] of g.cells) plot(cx + gx * scale, y + gy * scale, scale);
    cx += (g.w + 1) * scale;
  }
}

/** Capitalise and strip anything the alphabet cannot draw. Accents come off Latin letters; Cyrillic and Hebrew are kept whole. */
export function pixelSafe(text: string, max = 12): string {
  let out = '';
  for (const raw of text) {
    const plain = /[Ѐ-ӿא-ת]/.test(raw) ? raw : raw.normalize('NFD').replace(/[̀-֑ͯ-ׇ]/g, '');
    for (const c of plain) {
      const f = fold(c);
      if (GLYPHS.has(f)) out += f;
    }
  }
  return [...out.trim()].slice(0, max).join('');
}
