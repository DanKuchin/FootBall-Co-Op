import type Phaser from 'phaser';
import type { KitView } from '@fc/shared';

// Placeholder pixel footballers, generated at start-up so the build needs no
// art files yet. Two frames each: standing and mid-stride.

const STAND = [
  '..HHH..',
  '..SSS..',
  '..SSS..',
  '.TTTTT.',
  'TTTTTTT',
  'STTTTTA',
  '.TTTTT.',
  '.BBBBB.',
  '.BB.BB.',
  '.SS.SS.',
  '.KK.KK.',
  '.OO.OO.',
];

const STRIDE = [
  '..HHH..',
  '..SSS..',
  '..SSS..',
  '.TTTTT.',
  'TTTTTTT',
  'STTTTTA',
  '.TTTTT.',
  '.BBBBB.',
  '.BB.BB.',
  'SS...SS',
  'KK...KK',
  'OO...OO',
];

export const SPRITE_W = 9;
export const SPRITE_H = 14;
const OUTLINE = 0x0b1016;

const hex = (c: string) => parseInt(c.replace('#', ''), 16);

function drawFigure(scene: Phaser.Scene, key: string, rows: string[], colors: Record<string, number>): void {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // Dark outline first so the figure reads against the grass.
  g.fillStyle(OUTLINE, 1);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] !== '.') g.fillRect(x, y, 3, 3);
  });
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x]!;
      if (c === '.') continue;
      g.fillStyle(colors[c]!, 1);
      g.fillRect(x + 1, y + 1, 1, 1);
    }
  });
  g.generateTexture(key, SPRITE_W, SPRITE_H);
  g.destroy();
}

export function playerTextureKey(team: string, keeper: boolean, captain: boolean, stride: boolean): string {
  return `p-${team}-${keeper ? 'gk' : captain ? 'cap' : 'out'}-${stride ? 'b' : 'a'}`;
}

export function makeTeamTextures(scene: Phaser.Scene, team: string, kit: KitView): void {
  const variants: Array<{ keeper: boolean; captain: boolean }> = [
    { keeper: false, captain: false },
    { keeper: false, captain: true },
    { keeper: true, captain: false },
  ];
  for (const v of variants) {
    const shirt = hex(v.keeper ? kit.keeper : kit.shirt);
    const colors: Record<string, number> = {
      H: 0x2a1c14,
      S: 0xe2b48c,
      T: shirt,
      // The captain's armband sits where the far hand would be.
      A: v.captain ? 0xffd23f : 0xe2b48c,
      B: v.keeper ? 0x1a1a1a : hex(kit.shorts),
      K: v.keeper ? shirt : hex(kit.socks),
      O: 0x16181c,
    };
    for (const stride of [false, true]) {
      const key = playerTextureKey(team, v.keeper, v.captain, stride);
      if (scene.textures.exists(key)) scene.textures.remove(key);
      const rows = (stride ? STRIDE : STAND).map((r, i) => (v.captain && i === 4 ? 'TTTTTTA' : r));
      drawFigure(scene, key, rows, colors);
    }
  }
}

export function makeBallTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('ball')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(OUTLINE, 1);
  g.fillRect(1, 0, 3, 5);
  g.fillRect(0, 1, 5, 3);
  g.fillStyle(0xffffff, 1);
  g.fillRect(1, 1, 3, 3);
  g.fillStyle(0xc9d2dc, 1);
  g.fillRect(3, 3, 1, 1);
  g.generateTexture('ball', 5, 5);
  g.destroy();
}
