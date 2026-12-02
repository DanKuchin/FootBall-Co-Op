import { useEffect, useRef, useState } from 'react';
import { BOARDROOM, type RoomView, type StationId } from '@fc/shared';
import { connection } from '../connection';
import { keyLetter, useT } from '../i18n';
import { seatColor } from '../seats';
import { paintBell, paintPerson, paintRoom, paintTvOn } from './art';

const B = BOARDROOM;

/** Where each station's name plate hangs, in room pixels. */
const PLATES: Record<StationId, { x: number; y: number }> = {
  tactics: { x: B.stations.tactics.x, y: 47 },
  tv: { x: B.stations.tv.x, y: 47 },
  development: { x: B.stations.development.x, y: 47 },
  recruitment: { x: 25, y: 143 },
  analysis: { x: B.w - 25, y: 143 },
  table: { x: B.stations.table.x, y: 173 },
};

const STATIONS = Object.keys(B.stations) as StationId[];

/** Where to stand to be at a station: its spot, or for the table the chair nearest to you. */
export function standAt(station: StationId, from: [number, number]): [number, number] {
  if (station !== 'table') return [B.stations[station].x, B.stations[station].y];
  return [...B.chairs].sort((a, b) => Math.hypot(a[0] - from[0], a[1] - from[1]) - Math.hypot(b[0] - from[0], b[1] - from[1]))[0]!;
}

export function walkTo(station: StationId, youId: string): void {
  const [x, y] = standAt(station, connection.positions.get(youId) ?? [B.w / 2, B.h / 2]);
  // Stand a little to one side by seat, so two people at a station are not on top of each other.
  const seat = connection.getState().room?.members.find((m) => m.id === youId)?.seat ?? 0;
  const side = station === 'table' ? 0 : (seat - 1.5) * 9;
  connection.sendQuiet({ type: 'walk', x: x + side, y: y + (station === 'table' ? 0 : (seat % 2) * 3) });
}

/**
 * The boardroom: click the floor (or a name plate) to walk there, or use the
 * arrow keys. Everyone is drawn where the server says they are.
 */
export function BoardroomCanvas({
  room,
  youId,
  speaking,
  marks,
}: {
  room: RoomView;
  youId: string;
  speaking: Set<string>;
  /** A word under a station's name plate ("your reports", "Ben is here"). */
  marks: Partial<Record<StationId, string>>;
}) {
  const { t } = useT();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tags = useRef(new Map<string, HTMLDivElement>());
  const live = useRef({ room, youId, speaking });
  live.current = { room, youId, speaking };
  const [scale, setScale] = useState(2);

  // Whole-number scaling keeps every pixel square.
  useEffect(() => {
    const el = wrap.current!;
    const fit = () => setScale(Math.max(1, Math.min(5, Math.floor(el.clientWidth / B.w))));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = canvas.current!.getContext('2d')!;
    const still = document.createElement('canvas');
    still.width = B.w;
    still.height = B.h;
    paintRoom(still.getContext('2d')!);
    /** Where each member is drawn: easing after the server's position so walking looks smooth. */
    const shown = new Map<string, { x: number; y: number; left: boolean; moving: boolean }>();
    let raf = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { room: r, youId: me, speaking: talk } = live.current;
      c.imageSmoothingEnabled = false;
      c.drawImage(still, 0, 0);
      if (r.tv) paintTvOn(c, now);
      paintBell(c, r.voice.bell ? Math.sin(now / 45) : 0);

      // A ring on the floor where you can stand to use each station; brighter under your own feet.
      const mine = r.members.find((m) => m.id === me);
      for (const id of STATIONS) {
        if (id === 'table') continue;
        const s = B.stations[id];
        c.fillStyle = mine?.at === id ? 'rgba(255, 213, 107, 0.5)' : 'rgba(239, 230, 207, 0.16)';
        for (let a = 0; a < 16; a++) {
          if (a % 2 && mine?.at !== id) continue;
          c.fillRect(Math.round(s.x + Math.cos((a / 16) * Math.PI * 2) * 11), Math.round(s.y + 1 + Math.sin((a / 16) * Math.PI * 2) * 4), 1, 1);
        }
      }

      const order = r.members
        .map((m) => {
          const target = connection.positions.get(m.id) ?? m.pos;
          let p = shown.get(m.id);
          if (!p) shown.set(m.id, (p = { x: target[0], y: target[1], left: false, moving: false }));
          const dx = target[0] - p.x;
          const dy = target[1] - p.y;
          const d = Math.hypot(dx, dy);
          const step = Math.min(d, Math.max(B.speed * 1.25 * dt, d > 40 ? d : 0));
          p.moving = d > 0.6;
          if (p.moving) {
            p.x += (dx / d) * step;
            p.y += (dy / d) * step;
            if (Math.abs(dx) > 0.3) p.left = dx < 0;
          }
          return { m, p };
        })
        .sort((a, b) => a.p.y - b.p.y);
      for (const { m, p } of order) {
        if (talk.has(m.id)) {
          // Sound: a ring round whoever you can hear.
          c.fillStyle = seatColor(m.seat);
          for (let a = 0; a < 20; a++) c.fillRect(Math.round(p.x + Math.cos((a / 20) * Math.PI * 2) * (8 + ((now / 160) % 3))), Math.round(p.y - 1 + Math.sin((a / 20) * Math.PI * 2) * 3), 1, 1);
        }
        paintPerson(c, p.x, p.y, m.seat, { step: p.moving ? 1 + (Math.floor(now / 140) % 2) : 0, left: p.left, away: !m.connected });
        const tag = tags.current.get(m.id);
        if (tag) {
          tag.style.left = `${(p.x / B.w) * 100}%`;
          tag.style.top = `${((p.y - 18) / B.h) * 100}%`;
          tag.style.transform = 'translate(-50%, -100%)';
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Arrow keys and WASD walk; holding a key keeps you going.
  useEffect(() => {
    const held = new Set<string>();
    const DIRS: Record<string, [number, number]> = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName);
    const push = () => {
      let dx = 0;
      let dy = 0;
      for (const k of held) {
        dx += DIRS[k]![0];
        dy += DIRS[k]![1];
      }
      const at = connection.positions.get(live.current.youId);
      if (!at || (!dx && !dy)) return;
      connection.sendQuiet({ type: 'walk', x: at[0] + dx * 26, y: at[1] + dy * 26 });
    };
    const down = (e: KeyboardEvent) => {
      const k = keyLetter(e);
      if (!DIRS[k] || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      if (!held.has(k)) {
        held.add(k);
        push();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = keyLetter(e);
      if (!held.delete(k)) return;
      const at = connection.positions.get(live.current.youId);
      // Let go: stop where you are.
      if (!held.size && at) connection.sendQuiet({ type: 'walk', x: at[0], y: at[1] });
      else push();
    };
    const timer = window.setInterval(push, 160);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const click = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const box = e.currentTarget.getBoundingClientRect();
    connection.sendQuiet({ type: 'walk', x: ((e.clientX - box.left) / box.width) * B.w, y: ((e.clientY - box.top) / box.height) * B.h });
  };

  return (
    <div className="boardroom-wrap" ref={wrap}>
      <div className="boardroom" data-testid="boardroom" style={{ width: B.w * scale, height: B.h * scale, ['--s' as string]: scale }} onClick={click}>
        <canvas ref={canvas} width={B.w} height={B.h} />
        {STATIONS.map((id) => {
          const here = room.members.find((m) => m.id === youId)?.at === id;
          return (
            <button
              key={id}
              className={`plate-btn${here ? ' here' : ''}${marks[id] ? ' marked' : ''}`}
              data-testid={`go-${id}`}
              style={{ left: `${(PLATES[id].x / B.w) * 100}%`, top: `${(PLATES[id].y / B.h) * 100}%` }}
              onClick={() => walkTo(id, youId)}
              title={t.boardroom.walkTo[id]}
            >
              {t.stations[id]}
              {marks[id] && <small>{marks[id]}</small>}
            </button>
          );
        })}
        {room.members.map((m) => (
          <div
            key={m.id}
            className={`walker-tag${m.id === youId ? ' you' : ''}${speaking.has(m.id) ? ' speaking' : ''}`}
            ref={(el) => {
              if (el) tags.current.set(m.id, el);
              else tags.current.delete(m.id);
            }}
            style={{ borderColor: seatColor(m.seat) }}
          >
            {m.name}
            {m.mic === 'muted' && <i className="mic muted" title={t.voice.mutedTitle} />}
            {m.mic === 'on' && <i className="mic on" title={t.voice.micOnTitle} />}
          </div>
        ))}
      </div>
    </div>
  );
}
