import Link from "next/link";
import type { Plant } from "@/data/plants";
import VeggieIcon from "@/components/VeggieIcon";
import styles from "./specimen.module.css";

interface PlantCardProps {
  plant: Plant;
  /** When set, links carry ?zone=N and is used for the detail calendar. */
  zone?: number;
  /**
   * Optional control (usually a compact SaveButton) pinned to the card's
   * top-right corner. It sits above the stretched link, so it stays its own
   * click target instead of being nested inside the <a>.
   */
  action?: React.ReactNode;
}

type MetaKind = "sun" | "water" | "spacing" | "time";

/** Tiny line icons for card/detail meta (currentColor, decorative). */
export function MetaIcon({
  kind,
  className = "h-3.5 w-3.5",
}: {
  kind: MetaKind;
  className?: string;
}) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (kind === "sun")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    );
  if (kind === "water")
    return (
      <svg {...common}>
        <path d="M12 2.7c3.6 4.3 6 7.6 6 10.8a6 6 0 0 1-12 0c0-3.2 2.4-6.5 6-10.8Z" />
      </svg>
    );
  if (kind === "spacing")
    return (
      <svg {...common}>
        <path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

/** "1-2 inches / week" → "1-2 in/wk" for the compact card meta. */
function compactWater(water: string): string {
  return water.replace(/\s*inch(es)?\s*\/\s*week/i, " in/wk");
}

/**
 * PlantCard — a "specimen" card: the plant's icon under a soft grow-light
 * halo, its name in Fraunces, and sun / water / spacing as compact meta.
 * Hover lifts the card and lights its edge. Server component; interactivity
 * (save) arrives through the `action` slot.
 */
export default function PlantCard({ plant, zone, action }: PlantCardProps) {
  const href =
    zone != null ? `/plant/${plant.id}?zone=${zone}` : `/plant/${plant.id}`;

  const meta: { kind: MetaKind; label: string; value: string }[] = [
    { kind: "sun", label: "Sun", value: plant.sun },
    { kind: "water", label: "Water", value: compactWater(plant.water) },
    { kind: "spacing", label: "Spacing", value: plant.seedSpacing },
  ];

  return (
    <article
      className={`gg-card group relative flex h-full flex-row overflow-hidden sm:flex-col ${styles.card}`}
    >
      {/* Icon well */}
      <div
        className={`relative flex w-28 shrink-0 items-center justify-center border-r border-border/70 sm:h-36 sm:w-auto sm:border-b sm:border-r-0 ${styles.halo}`}
      >
        <span aria-hidden="true" className={`relative ${styles.icon}`}>
          <VeggieIcon emoji={plant.emoji} name={plant.name} size={68} />
        </span>
        <span className="gg-chip absolute left-3 top-3 hidden px-2.5 py-0.5 text-xs sm:inline-flex">
          {plant.category}
        </span>
        {plant.waterWise ? (
          <span className="gg-chip absolute bottom-3 left-3 hidden border-lavender/40 px-2.5 py-0.5 text-xs text-lavender sm:inline-flex">
            <MetaIcon kind="water" className="h-3 w-3" />
            Water-wise
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5 sm:pt-4">
        {/* Mobile: category + water-wise move out of the narrow icon well. */}
        <p className="mb-1 flex items-center gap-2 pr-20 text-[0.7rem] font-semibold uppercase tracking-wider text-text-dim sm:hidden">
          {plant.category}
          {plant.waterWise ? (
            <span className="flex items-center gap-1 text-lavender">
              <MetaIcon kind="water" className="h-3 w-3" />
              Water-wise
            </span>
          ) : null}
        </p>
        <h3 className="text-xl leading-tight text-mist transition-colors group-hover:text-glow-soft">
          {/* Stretched link: the whole card is the click target. */}
          <Link
            href={href}
            className="text-inherit no-underline after:absolute after:inset-0 after:rounded-[inherit] after:content-['']"
          >
            {plant.name}
          </Link>
        </h3>

        <dl className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-[0.8125rem] text-text-muted">
          {meta.map((m) => (
            <div key={m.label} className="flex items-center gap-1.5">
              <dt className="sr-only">{m.label}</dt>
              <span className="text-leaf">
                <MetaIcon kind={m.kind} />
              </span>
              <dd>{m.value}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-auto flex items-center gap-1 pt-3 text-xs font-medium text-text-dim transition-colors group-hover:text-glow sm:pt-4">
          <MetaIcon kind="time" className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 truncate" title={plant.growingDuration}>
            {plant.growingDuration || "Perennial"}
          </span>
          <span
            aria-hidden="true"
            className="ml-auto shrink-0 whitespace-nowrap pl-2 transition-transform group-hover:translate-x-1"
          >
            Grow guide →
          </span>
        </p>
      </div>

      {action ? <div className="absolute right-3 top-3 z-10">{action}</div> : null}
    </article>
  );
}
