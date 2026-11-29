import type Phaser from 'phaser';
import type { MatchStatic } from '@fc/shared';
import { hash2, rgb, shade, type RGB } from './painter';

// Placeholder pixel footballers, generated at start-up so the build needs no
// art files yet. Each player gets his own skin, hair and haircut; the run
// cycle is one stride frame, mirrored for the other leg.

const HEADS = [
  ['..HHH..', '.HHHHH.', '..SSS..', '..SSS..'],
  ['.......', '..HHH..', '..SSS..', '..SSS..'],
  ['..HHH..', '.HHHHH.', '.HSSSH.', '..SSS..'],
  ['.HHHHH.', '.HHHHH.', '..SSS..', '..SSS..'],
];

const STAND = ['.TTTTt.', 'TTTTTtt', 'ATTTTtS', '.TTTTt.', '.BBBBb.', '.BB.Bb.', '.SS.SS.', '.KK.KK.', '.OO.OO.'];
const STRIDE = ['.TTTTtS', 'TTTTTtt', 'ATTTTt.', '.TTTTt.', '.BBBBb.', '.BB.Bb.', '.SS.KK.', '.KK.OO.', '.OO....'];

export const SPRITE_W = 9;
export const SPRITE_H = 15;
const OUTLINE = '#0b1016';
const SKINS = ['#f0c8a0', '#dba878', '#a9713f', '#70482a'];
const HAIRS = ['#2a1c14', '#5a3a1c', '#c9a23f', '#101014', '#7a2e1a'];

const css = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;

function drawFigure(scene: Phaser.Scene, key: string, rows: string[], colors: Record<string, RGB>): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, SPRITE_W, SPRITE_H)!;
  const ctx = tex.getContext();
  // Dark outline first so the figure reads against the grass.
  ctx.fillStyle = OUTLINE;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] !== '.') ctx.fillRect(x, y, 3, 3);
  });
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x]!;
      if (c === '.') continue;
      ctx.fillStyle = css(colors[c]!);
      ctx.fillRect(x + 1, y + 1, 1, 1);
    }
  });
  tex.refresh();
}

export const playerTextureKey = (index: number, stride: boolean) => `pl-${index}-${stride ? 'run' : 'stand'}`;

export function makePlayerTextures(scene: Phaser.Scene, info: MatchStatic): void {
  for (let i = 0; i < 22; i++) {
    const team = i < 11 ? info.home : info.away;
    const def = team.players[i % 11]!;
    const keeper = def.line === 'gk';
    const shirt = rgb(keeper ? team.kit.keeper : team.kit.shirt);
    const shorts = keeper ? rgb('#1c1c22') : rgb(team.kit.shorts);
    const skin = rgb(SKINS[Math.floor(hash2(i, 11) * SKINS.length)]!);
    const colors: Record<string, RGB> = {
      H: rgb(HAIRS[Math.floor(hash2(i, 23) * HAIRS.length)]!),
      S: skin,
      T: shirt,
      t: shade(shirt, 0.8),
      // The captain's armband sits at the end of the near arm.
      A: def.captain ? rgb('#ffd23f') : skin,
      B: shorts,
      b: shade(shorts, 0.8),
      K: keeper ? shirt : rgb(team.kit.socks),
      O: rgb('#16181c'),
    };
    const head = HEADS[Math.floor(hash2(i, 37) * HEADS.length)]!;
    drawFigure(scene, playerTextureKey(i, false), [...head, ...STAND], colors);
    drawFigure(scene, playerTextureKey(i, true), [...head, ...STRIDE], colors);
  }
}

export function makeBallTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('ball')) return;
  const tex = scene.textures.createCanvas('ball', 5, 5)!;
  const ctx = tex.getContext();
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(1, 0, 3, 5);
  ctx.fillRect(0, 1, 5, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1, 1, 3, 3);
  ctx.fillStyle = '#c1cad6';
  ctx.fillRect(3, 3, 1, 1);
  ctx.fillRect(2, 2, 1, 1);
  tex.refresh();
}
