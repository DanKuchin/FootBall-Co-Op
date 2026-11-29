import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import type { MatchStatic } from '@fc/shared';
import { connection } from '../connection';
import { PitchScene, type PitchSceneOptions } from './PitchScene';

/** Whole-number zoom keeps the pixel art crisp at any window size. */
function fit(el: HTMLElement): { width: number; height: number; zoom: number } {
  const cw = Math.max(240, el.clientWidth);
  const ch = Math.max(135, el.clientHeight);
  const zoom = Math.max(1, Math.round(cw / 470));
  return { width: Math.floor(cw / zoom), height: Math.floor(ch / zoom), zoom };
}

export default function PitchView({ info }: { info: MatchStatic }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current!;
    const size = fit(el);
    const scene = new PitchScene();
    const options: PitchSceneOptions = {
      info,
      onPoint: (x, y) => connection.send({ type: 'ping', x, y }),
      memberName: (id) => connection.getState().room?.members.find((m) => m.id === id)?.name ?? '',
    };
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: el,
      backgroundColor: '#070a14',
      banner: false,
      audio: { noAudio: true },
      render: { pixelArt: true, antialias: false, roundPixels: true },
      scale: { mode: Phaser.Scale.NONE, width: size.width, height: size.height, zoom: size.zoom },
      input: { keyboard: false, mouse: true, touch: true, gamepad: false },
    });
    game.scene.add('pitch', scene, true, options);

    if (connection.lastFrame) scene.pushFrame(connection.lastFrame);
    const offFrame = connection.onFrame((f) => scene.pushFrame(f));
    const offPing = connection.onPing((p) => scene.addPing(p));
    const offCallout = connection.onCallout((c) => scene.addCallout(c));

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
      offPing();
      offCallout();
      game.destroy(true);
    };
  }, [info]);

  return (
    <div
      ref={host}
      className="pitch-canvas"
      role="img"
      aria-label="Live match pitch. Click to point at a spot for the other board members."
    />
  );
}
