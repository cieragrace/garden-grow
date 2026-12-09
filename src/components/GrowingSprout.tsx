/**
 * GrowingSprout — the hero's living mascot, styled after inspo 01: a lime
 * seedling glowing in near-black soil over a faint bioluminescent grid.
 * It grows out of the soil, unfurls two leaves, pops a marigold bloom, then
 * sways gently forever while its light halo breathes and the grid nodes at
 * its base pulse. Server component; all motion lives in globals.css
 * (gg-sprout-* keyframes) and is disabled under prefers-reduced-motion,
 * where it renders fully grown and still.
 */

/** Grid rays converge on a vanishing point above the plant (100, 60). */
const RAYS: ReadonlyArray<readonly [number, number]> = [
  [47.6, 20],
  [73.8, 60],
  [100, 100],
  [126.2, 140],
  [152.4, 180],
];
/** Nodes on ray / cross-line intersections: [cx, cy, pulse delay s]. */
const NODES: ReadonlyArray<readonly [number, number, number]> = [
  [69.5, 144, 0.2],
  [130.5, 144, 1.4],
  [100, 158, 2.3],
  [28.7, 158, 3.1],
  [171.3, 158, 0.9],
];

const stop = (color: string, opacity = 1) => ({
  stopColor: color,
  stopOpacity: opacity,
});

export default function GrowingSprout({ className }: { className?: string }) {
  return (
    <span className={`gg-sprout ${className ?? ""}`} aria-hidden="true">
      <svg
        viewBox="0 0 200 170"
        width={230}
        height={196}
        className="h-auto w-[220px] overflow-visible sm:w-[290px]"
        role="presentation"
        focusable="false"
      >
        <defs>
          <radialGradient id="ggs-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" style={stop("var(--color-glow)", 0.55)} />
            <stop offset="40%" style={stop("var(--color-leaf)", 0.2)} />
            <stop offset="100%" style={stop("var(--color-leaf)", 0)} />
          </radialGradient>
          <radialGradient id="ggs-gridfade" cx="50%" cy="20%" r="70%">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="100%" stopColor="#000" />
          </radialGradient>
          <mask id="ggs-gridmask">
            <rect x={0} y={128} width={200} height={42} fill="url(#ggs-gridfade)" />
          </mask>
          <radialGradient id="ggs-soil" cx="50%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#2a4430" />
            <stop offset="100%" style={stop("var(--color-forest)", 0)} />
          </radialGradient>
          <linearGradient id="ggs-stem" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" style={stop("var(--color-leaf)")} />
            <stop offset="100%" style={stop("var(--color-glow)")} />
          </linearGradient>
          <linearGradient id="ggs-leaf-l" x1="1" y1="1" x2="0" y2="0">
            <stop offset="0%" style={stop("var(--color-leaf)")} />
            <stop offset="100%" style={stop("var(--color-glow)")} />
          </linearGradient>
          <linearGradient id="ggs-leaf-r" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" style={stop("var(--color-glow)")} />
            <stop offset="100%" style={stop("var(--color-glow-soft)")} />
          </linearGradient>
          <radialGradient id="ggs-petal" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="#ffd27a" />
            <stop offset="100%" style={stop("var(--color-marigold)")} />
          </radialGradient>
          <filter id="ggs-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Light bloom behind the plant */}
        <ellipse
          className="gg-sprout-halo"
          cx={100}
          cy={100}
          rx={92}
          ry={78}
          fill="url(#ggs-halo)"
        />

        {/* Bioluminescent grid in the soil */}
        <g mask="url(#ggs-gridmask)" stroke="var(--color-glow)" strokeWidth={0.7}>
          {RAYS.map(([top, bottom]) => (
            <line
              key={bottom}
              x1={top}
              y1={132}
              x2={bottom}
              y2={170}
              strokeOpacity={0.45}
            />
          ))}
          <line x1={38.9} y1={144} x2={161.1} y2={144} strokeOpacity={0.45} />
          <line x1={28.7} y1={158} x2={171.3} y2={158} strokeOpacity={0.4} />
        </g>
        {NODES.map(([cx, cy, d]) => (
          <circle
            key={`${cx}`}
            className="gg-sprout-node"
            cx={cx}
            cy={cy}
            r={2}
            fill="var(--color-glow-soft)"
            filter="url(#ggs-glow)"
            style={{ animationDelay: `${d}s` }}
          />
        ))}

        {/* Soil mound with a faint glow where the stem breaks ground */}
        <ellipse cx={100} cy={141} rx={40} ry={6} fill="url(#ggs-soil)" opacity={0.9} />
        <ellipse
          cx={100}
          cy={139.5}
          rx={12}
          ry={2.4}
          fill="var(--color-glow)"
          opacity={0.55}
          filter="url(#ggs-glow)"
        />

        {/* The plant grows from the soil line */}
        <g className="gg-sprout-plant" filter="url(#ggs-glow)">
          <path
            d="M100 140 C 98.6 120, 101.4 104, 100 86"
            stroke="url(#ggs-stem)"
            strokeWidth={3.6}
            fill="none"
            strokeLinecap="round"
          />
          <g className="gg-sprout-leaf gg-sprout-leaf-l">
            <path
              d="M99.4 119 C 84 118.5, 71.5 109, 67 95.5 C 83.5 94.5, 96.6 104, 99.4 119 Z"
              fill="url(#ggs-leaf-l)"
            />
            <path
              d="M98.6 117.6 C 89 111, 78 103, 70.5 97"
              stroke="var(--color-glow-soft)"
              strokeOpacity={0.55}
              strokeWidth={0.7}
              fill="none"
            />
          </g>
          <g className="gg-sprout-leaf gg-sprout-leaf-r">
            <path
              d="M100.6 104 C 117.5 102, 130 92.5, 134.5 78.5 C 117.5 78.5, 103.4 88, 100.6 104 Z"
              fill="url(#ggs-leaf-r)"
            />
            <path
              d="M101.4 102.6 C 111 95, 122 87, 131.5 80.5"
              stroke="#f3ffe4"
              strokeOpacity={0.6}
              strokeWidth={0.7}
              fill="none"
            />
          </g>
          <g className="gg-sprout-bloom">
            <circle cx={107.8} cy={82} r={6.1} fill="url(#ggs-petal)" />
            <circle cx={102.5} cy={89.5} r={6.1} fill="url(#ggs-petal)" />
            <circle cx={93.6} cy={86.6} r={6.1} fill="url(#ggs-petal)" />
            <circle cx={93.6} cy={77.4} r={6.1} fill="url(#ggs-petal)" />
            <circle cx={102.5} cy={74.5} r={6.1} fill="url(#ggs-petal)" />
            <circle cx={100} cy={82} r={4.8} fill="#c8741c" />
            <circle cx={98.9} cy={80.9} r={1.6} fill="#ffe2a3" opacity={0.7} />
          </g>
        </g>
      </svg>
    </span>
  );
}
