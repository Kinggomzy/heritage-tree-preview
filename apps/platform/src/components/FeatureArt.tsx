/* Small decorative illustrations for feature cards. All aria-hidden; colours come from tokens. */
const A = 'var(--ember)';
const M = 'var(--moss)';
const G = 'var(--mint-2)';
const BG = 'var(--background)';
const PANEL = 'var(--surface-raised)';

type Spot = readonly [x: number, y: number, color: string];
type Card = readonly [x: number, y: number, rotate: number, color: string];

const pins: readonly Spot[] = [
  [40, 74, A],
  [108, 62, M],
  [176, 40, A],
];
const cards: readonly Card[] = [
  [30, 28, -8, A],
  [92, 20, 4, M],
  [150, 30, 10, G],
];
const people: readonly Spot[] = [
  [58, 64, A],
  [110, 50, M],
  [162, 64, G],
];

export function ArtTree() {
  return (
    <svg viewBox="0 0 220 120" className="art" aria-hidden="true" focusable="false">
      <path d="M110 30v24M110 54H55v22M110 54h55v22M55 76v18M165 76v18" className="art__line" />
      <circle cx="110" cy="22" r="11" fill={A} />
      <circle cx="55" cy="84" r="11" fill={G} />
      <circle cx="165" cy="84" r="11" fill={M} />
      <circle cx="55" cy="106" r="6" fill={M} opacity=".6" />
      <circle cx="165" cy="106" r="6" fill={M} opacity=".6" />
    </svg>
  );
}

export function ArtFan() {
  const arcs = [0, 1, 2].map((ring) => {
    const r1 = 22 + ring * 24;
    const r2 = r1 + 20;
    const parts = 2 ** (ring + 1);
    return Array.from({ length: parts }, (_, k) => {
      const a0 = Math.PI + (Math.PI * k) / parts + 0.02;
      const a1 = Math.PI + (Math.PI * (k + 1)) / parts - 0.02;
      const p = (r: number, a: number) => `${110 + r * Math.cos(a)} ${112 + r * Math.sin(a)}`;
      return (
        <path
          key={`${ring}-${k}`}
          d={`M${p(r1, a0)} A${r1} ${r1} 0 0 1 ${p(r1, a1)} L${p(r2, a1)} A${r2} ${r2} 0 0 0 ${p(r2, a0)}Z`}
          fill={k % 2 ? M : A}
          opacity={0.9 - ring * 0.22}
        />
      );
    });
  });
  return (
    <svg viewBox="0 0 220 120" className="art" aria-hidden="true" focusable="false">
      {arcs}
      <circle cx="110" cy="112" r="14" fill={BG} stroke={M} strokeWidth="2" />
    </svg>
  );
}

export function ArtTimeline() {
  return (
    <svg viewBox="0 0 220 120" className="art" aria-hidden="true" focusable="false">
      <path d="M16 60h188" className="art__line" />
      {[34, 84, 124, 178].map((x, n) => (
        <g key={x}>
          <circle cx={x} cy="60" r="7" fill={n % 2 ? M : A} />
          <path d={`M${x} ${n % 2 ? 70 : 50}v${n % 2 ? 14 : -14}`} className="art__line" />
          <rect
            x={x - 20}
            y={n % 2 ? 86 : 18}
            width="40"
            height="16"
            rx="8"
            fill="currentColor"
            opacity=".18"
          />
        </g>
      ))}
    </svg>
  );
}

export function ArtMap() {
  return (
    <svg viewBox="0 0 220 120" className="art" aria-hidden="true" focusable="false">
      <path d="M20 90c30-20 50 10 80-10s50 0 100-30" className="art__line" strokeDasharray="3 6" />
      {pins.map(([x, y, color]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="16" fill={color} opacity=".2" />
          <path
            d="M0 12S-9 3-9-3a9 9 0 0 1 18 0C9 3 0 12 0 12Z"
            fill={color}
            transform="translate(0 -8)"
          />
          <circle cy="-11" r="3" fill={BG} />
        </g>
      ))}
    </svg>
  );
}

export function ArtMedia() {
  return (
    <svg viewBox="0 0 220 120" className="art" aria-hidden="true" focusable="false">
      {cards.map(([x, y, rotate, color]) => (
        <g key={x} transform={`rotate(${rotate} ${x + 30} ${y + 38})`}>
          <rect x={x} y={y} width="60" height="76" rx="8" fill={PANEL} stroke={color} />
          <rect x={x + 6} y={y + 6} width="48" height="46" rx="5" fill={color} opacity=".25" />
          <circle cx={x + 30} cy={y + 24} r="8" fill={color} />
          <path d={`M${x + 14} ${y + 52}q16-18 32 0`} fill={color} />
        </g>
      ))}
    </svg>
  );
}

export function ArtPrivacy() {
  return (
    <svg viewBox="0 0 220 120" className="art" aria-hidden="true" focusable="false">
      {[46, 34, 22].map((r, n) => (
        <circle
          key={r}
          cx="110"
          cy="60"
          r={r}
          fill="none"
          stroke={M}
          opacity={0.18 + n * 0.14}
          className="art__ring"
          style={{ animationDelay: `${n * 0.5}s` }}
        />
      ))}
      <rect x="92" y="54" width="36" height="28" rx="7" fill={M} />
      <path d="M99 54v-7a11 11 0 0 1 22 0v7" fill="none" stroke={M} strokeWidth="4" />
      <circle cx="110" cy="68" r="4" fill={BG} />
    </svg>
  );
}

export function ArtImport() {
  return (
    <svg viewBox="0 0 220 120" className="art" aria-hidden="true" focusable="false">
      <rect x="22" y="26" width="52" height="68" rx="8" fill={PANEL} stroke={A} />
      <path
        d="M32 46h32M32 58h32M32 70h20"
        stroke={A}
        strokeWidth="3"
        strokeLinecap="round"
        opacity=".7"
      />
      <path d="M88 60h40" className="art__line" strokeDasharray="2 6" />
      <path d="m122 52 10 8-10 8" fill="none" stroke={M} strokeWidth="3" strokeLinecap="round" />
      <path d="M170 38v16M170 54h-20v14M170 54h20v14" className="art__line" />
      <circle cx="170" cy="32" r="8" fill={A} />
      <circle cx="150" cy="74" r="8" fill={G} />
      <circle cx="190" cy="74" r="8" fill={M} />
    </svg>
  );
}

export function ArtInvite() {
  return (
    <svg viewBox="0 0 220 120" className="art" aria-hidden="true" focusable="false">
      {people.map(([x, y, color]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="22" fill={PANEL} stroke={color} strokeWidth="2" />
          <circle cx={x} cy={y - 4} r="7" fill={color} />
          <path d={`M${x - 12} ${y + 14}a12 10 0 0 1 24 0`} fill={color} />
        </g>
      ))}
      <circle cx="186" cy="30" r="13" fill={M} />
      <path d="M186 24v12M180 30h12" stroke={BG} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
