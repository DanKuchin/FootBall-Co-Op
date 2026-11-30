import { seatColor } from './seats';

// Board-member portraits, drawn as pixels so they match the pitch art.
// Each seat at the table has its own face; the tie carries the seat colour.

const BODY = ['.JJWTWJJ.', 'JJJJTJJJJ'];

export const FACES: Array<{ rows: string[]; hair: string; skin: string; jacket: string }> = [
  {
    rows: ['..HHHHH..', '.HHHHHHH.', '.HSSSSSH.', '.SESSSES.', '.SSSSSSS.', '..SSMSS..', '...SSS...'],
    hair: '#2a1c14',
    skin: '#f0c8a0',
    jacket: '#27345c',
  },
  {
    rows: ['..HHHHH..', '.HHHHHHH.', 'HHSSSSSHH', 'HSESSSESH', 'HSSSSSSSH', 'H.SSMSS.H', '...SSS...'],
    hair: '#8a3b1e',
    skin: '#dba878',
    jacket: '#3b3f4a',
  },
  {
    rows: ['.........', '..SSSSS..', '.SSSSSSS.', '.GEGSGEG.', '.SSSSSSS.', '..HHMHH..', '...HHH...'],
    hair: '#3a2a20',
    skin: '#8f5f3c',
    jacket: '#5a3a26',
  },
  {
    rows: ['...HHH...', '..HHHHH..', '.HHSSSHH.', '.SESSSES.', '.SSSSSSS.', '..SSMSS..', '...SSS...'],
    hair: '#d9b24c',
    skin: '#e3b58a',
    jacket: '#2f5a3c',
  },
];

export function PixelAvatar({ seat, size = 36, away = false }: { seat: number; size?: number; away?: boolean }) {
  const face = FACES[seat % FACES.length]!;
  const colors: Record<string, string> = {
    H: face.hair,
    S: face.skin,
    J: face.jacket,
    E: '#16161d',
    M: '#a8443c',
    G: '#20242c',
    W: '#efe6cf',
    T: seatColor(seat),
  };
  const rows = [...face.rows, ...BODY];
  return (
    <svg
      className={`avatar${away ? ' away' : ''}`}
      width={size}
      height={size}
      viewBox="-1 -1 11 11"
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{ borderColor: seatColor(seat) }}
    >
      <rect x={-1} y={-1} width={11} height={11} fill="#1b2233" />
      {rows.flatMap((row, y) =>
        [...row].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={colors[c]} />)),
      )}
    </svg>
  );
}

/** A tiny tactics-board sketch of where the back four stands. */
export function LineDiagram({ kind, active, shirt }: { kind: 'high' | 'deep'; active: boolean; shirt: string }) {
  const x = kind === 'high' ? 23 : 12;
  return (
    <svg className={`diagram${active ? ' active' : ''}`} viewBox="0 0 44 26" shapeRendering="crispEdges" aria-hidden="true">
      <rect width={44} height={26} fill="#2a8240" />
      {[0, 2, 4].map((i) => (
        <rect key={i} x={i * 8 + 4} y={0} width={8} height={26} fill="#2f8f46" />
      ))}
      <rect x={0} y={0} width={44} height={1} fill="#f3f7f0" />
      <rect x={0} y={25} width={44} height={1} fill="#f3f7f0" />
      <rect x={0} y={0} width={1} height={26} fill="#f3f7f0" />
      <rect x={43} y={0} width={1} height={26} fill="#f3f7f0" opacity={0.6} />
      <rect x={1} y={6} width={7} height={1} fill="#f3f7f0" />
      <rect x={1} y={19} width={7} height={1} fill="#f3f7f0" />
      <rect x={8} y={6} width={1} height={14} fill="#f3f7f0" />
      <rect x={0} y={10} width={1} height={6} fill="#ffd23f" />
      {[1, 5, 9, 13, 17, 21].map((y) => (
        <rect key={y} x={x} y={y} width={1} height={3} fill="#efe6cf" opacity={0.75} />
      ))}
      {[3, 9, 15, 21].map((y) => (
        <g key={y}>
          <rect x={x - 1} y={y - 1} width={4} height={4} fill="#0b1016" />
          <rect x={x} y={y} width={2} height={2} fill={shirt} />
        </g>
      ))}
    </svg>
  );
}
