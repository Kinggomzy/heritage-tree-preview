import { useId, type CSSProperties } from 'react';

type Node = { x: number; y: number; gen: number; i: number };

const W = 640;
const H = 600;
const GENS = 3; // generations above the root person
const rowY = (gen: number) => H - 80 - gen * 165;

function buildNodes(): { nodes: Node[]; links: Array<[Node, Node]> } {
  const nodes: Node[] = [];
  const links: Array<[Node, Node]> = [];
  const byGen: Node[][] = [];
  let index = 0;
  for (let gen = 0; gen <= GENS; gen++) {
    const count = 2 ** gen;
    const span = W - 120 - (GENS - gen) * 0;
    const row: Node[] = [];
    for (let k = 0; k < count; k++) {
      const x = count === 1 ? W / 2 : 60 + (span * (k + 0.5)) / count;
      row.push({ x, y: rowY(gen), gen, i: index++ });
    }
    byGen.push(row);
    nodes.push(...row);
  }
  for (let gen = 1; gen <= GENS; gen++)
    byGen[gen].forEach((node, k) => links.push([byGen[gen - 1][Math.floor(k / 2)], node]));
  return { nodes, links };
}

const mix = (t: number) => {
  // gold (oldest) → peacock (youngest)
  const a = [230, 193, 122];
  const b = [116, 211, 212];
  return `rgb(${a.map((v, n) => Math.round(v + (b[n] - v) * (1 - t))).join(' ')})`;
};

/** Decorative pedigree of light. Aria-hidden: it carries no information. */
export function Constellation({ className = '' }: { className?: string }) {
  const uid = `cst${useId().replace(/\W/g, '')}`;
  const glowId = `${uid}glow`;
  const routeId = `${uid}route`;
  const { nodes, links } = buildNodes();
  const radius = (gen: number) => 36 - gen * 5.5;
  return (
    <svg
      className={`constellation ${className}`}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <path
          id={routeId}
          d={`M${W / 2} ${rowY(0)} C ${W / 2} ${rowY(1)}, 160 ${rowY(1)}, 160 ${rowY(2)} S 110 ${rowY(3)}, 90 ${rowY(3)}`}
        />
      </defs>
      {links.map(([from, to], n) => {
        const mid = (from.y + to.y) / 2;
        return (
          <path
            key={n}
            className="constellation__link"
            pathLength={1}
            d={`M${from.x} ${from.y} C ${from.x} ${mid}, ${to.x} ${mid}, ${to.x} ${to.y}`}
            stroke={mix(to.gen / GENS)}
            style={{ '--d': `${0.25 + to.gen * 0.28 + (n % 8) * 0.03}s` } as CSSProperties}
          />
        );
      })}
      <g filter={`url(#${glowId})`}>
        {nodes.map((node) => (
          <circle
            key={node.i}
            className="constellation__aura"
            cx={node.x}
            cy={node.y}
            r={radius(node.gen) + 9}
            fill={mix(node.gen / GENS)}
            style={{ '--d': `${0.15 + node.gen * 0.28 + (node.i % 5) * 0.04}s` } as CSSProperties}
          />
        ))}
      </g>
      {nodes.map((node) => {
        const r = radius(node.gen);
        const color = mix(node.gen / GENS);
        return (
          <g
            key={node.i}
            className="constellation__node"
            transform={`translate(${node.x} ${node.y})`}
            style={{ '--d': `${0.15 + node.gen * 0.28 + (node.i % 5) * 0.04}s` } as CSSProperties}
          >
            <circle r={r} className="constellation__disc" stroke={color} />
            <circle cy={-r * 0.2} r={r * 0.3} fill={color} opacity="0.9" />
            <path
              d={`M${-r * 0.55} ${r * 0.62} a${r * 0.55} ${r * 0.5} 0 0 1 ${r * 1.1} 0`}
              fill={color}
              opacity="0.9"
            />
          </g>
        );
      })}
      {[11, 5].map((r) => (
        <circle
          key={r}
          r={r}
          className={r > 5 ? 'constellation__spark-halo' : 'constellation__spark'}
        >
          <animateMotion dur="7s" begin="2.4s" repeatCount="indefinite" rotate="auto">
            <mpath href={`#${routeId}`} />
          </animateMotion>
        </circle>
      ))}
    </svg>
  );
}
