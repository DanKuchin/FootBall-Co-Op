// A 3x5 pixel alphabet for labels drawn inside the pitch canvas, where web
// fonts would blur at the canvas's low native resolution.

const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101111011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010',
  '8': '111101111101111', '9': '111101111001110',
  '!': '010010010000010', '-': '000000111000000', '>': '100010001010100', '<': '001010100010001',
  '.': '000000000000010', ':': '000010000010000', "'": '010010000000000', ' ': '000000000000000',
};

export const GLYPH_W = 3;
export const GLYPH_H = 5;

export function textWidth(text: string, scale = 1): number {
  return text.length ? (text.length * 4 - 1) * scale : 0;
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
  for (const ch of text.toUpperCase()) {
    const g = GLYPHS[ch] ?? GLYPHS[' ']!;
    for (let i = 0; i < 15; i++) {
      if (g[i] === '1') plot(cx + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale);
    }
    cx += 4 * scale;
  }
}

/** Uppercase and strip anything the alphabet cannot draw. */
export function pixelSafe(text: string, max = 12): string {
  return text
    .normalize('NFD')
    .toUpperCase()
    .replace(/[^A-Z0-9 !.:'<>-]/g, '')
    .trim()
    .slice(0, max);
}
