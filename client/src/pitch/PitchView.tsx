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

    // Keep the canvas matched to its box. The box can change shape before the game has finished
    // starting (a clip opening over the tall review, say), so fit again once it is ready.
    const refit = () => {
      if (!game.isBooted) return;
      const next = fit(el);
      if (next.width === game.scale.width && next.height === game.scale.height && next.zoom === game.scale.zoom) return;
      if (next.zoom !== game.scale.zoom) game.scale.setZoom(next.zoom);
      game.scale.resize(next.width, next.height);
      // Phaser leaves the canvas's CSS size alone at zoom 1, which can strand a stale height. Set it ourselves.
      game.canvas.style.width = `${next.width * next.zoom}px`;
      game.canvas.style.height = `${next.height * next.zoom}px`;
    };
    const observer = new ResizeObserver(refit);
    observer.observe(el);
    game.events.once(Phaser.Core.Events.READY, () => {
      refit();
      // And once more after the first frame, when the layout around it has settled.
      game.events.once(Phaser.Core.Events.POST_STEP, refit);
    });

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
