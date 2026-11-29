import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import type { MatchStatic } from '@fc/shared';
import { connection } from '../connection';
import { PitchScene } from './PitchScene';

/** Whole-number zoom keeps the pixel art crisp at any window size. */
function fit(el: HTMLElement): { width: number; height: number; zoom: number } {
  const cw = Math.max(240, el.clientWidth);
  const ch = Math.max(135, el.clientHeight);
  const zoom = Math.max(1, Math.round(cw / 520));
  return { width: Math.floor(cw / zoom), height: Math.floor(ch / zoom), zoom };
}

export default function PitchView({ info }: { info: MatchStatic }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current!;
    const size = fit(el);
    const scene = new PitchScene();
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: el,
      backgroundColor: '#0d1218',
      banner: false,
      audio: { noAudio: true },
      render: { pixelArt: true, antialias: false, roundPixels: true },
      scale: { mode: Phaser.Scale.NONE, width: size.width, height: size.height, zoom: size.zoom },
      input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    });
    game.scene.add('pitch', scene, true, { info });

    if (connection.lastFrame) scene.pushFrame(connection.lastFrame);
    const offFrame = connection.onFrame((f) => scene.pushFrame(f));

    const observer = new ResizeObserver(() => {
      const next = fit(el);
      if (next.width === game.scale.width && next.height === game.scale.height && next.zoom === game.scale.zoom) return;
      game.scale.setZoom(next.zoom);
      game.scale.resize(next.width, next.height);
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      offFrame();
      game.destroy(true);
    };
  }, [info]);

  return <div ref={host} className="pitch-canvas" aria-label="Live match pitch" role="img" />;
}
