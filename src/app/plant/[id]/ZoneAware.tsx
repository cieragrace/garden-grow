"use client";

/**
 * ZoneAware — the zone-dependent slice of the plant detail page: the planting
 * calendar (shifted for the visitor's zone from the ?zone= query param) and
 * the companion chips (which carry the zone forward on their links).
 *
 * Isolated as a client component so the page itself can prerender statically:
 * reading searchParams in the server component would force every plant page
 * dynamic. Zone-independent sections (care facts, how-to-plant) stay server-
 * rendered and are threaded through as `children` to preserve section order.
 */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { matchableZone, type Plant } from "@/data/plants";
import PlantCalendar from "@/components/PlantCalendar";
import Companions from "@/components/Companions";

/** Parse a sane zone (1–13) from the query string, or null. */
function parseZone(raw: string | null): number | null {
  if (!raw) return null;
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1 || n > 13) return null;
  return n;
}

export default function ZoneAware({
  plant,
  children,
}: {
  plant: Plant;
  children?: React.ReactNode;
}) {
  const zone = parseZone(useSearchParams().get("zone"));
  // Fall back to the dataset's baseline (zone 6) so the calendar still renders.
  const calendarZone = zone ?? 6;
  // Only treat the calendar as authoritative when an explicit zone is both
  // provided AND within this plant's recommended zones. Tropical zones 12–13
  // count as in-range whenever zone 11 is (see matchableZone).
  const zoneInRange = zone == null || plant.zones.includes(matchableZone(zone));

  return (
    <>
      {/* Planting calendar */}
      <div className="mt-10">
        {zone == null ? (
          <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-muted">
            <span className="gg-chip px-2.5 py-0.5 text-xs">Typical Zone 6</span>
            <span>
              <Link href="/" className="font-medium text-leaf hover:text-glow-soft">
                Enter your ZIP
              </Link>{" "}
              for windows tailored to your area.
            </span>
          </p>
        ) : null}
        <PlantCalendar
          plant={plant}
          zone={calendarZone}
          zoneInRange={zoneInRange}
        />
      </div>

      {/* Zone-independent sections, server-rendered by the page. */}
      {children}

      {/* Companion planting. The block itself belongs to Companions; this
          wrapper only sets it apart with a glowing divider and adds the
          next step into the hub. */}
      <div className="relative mt-14 pt-2">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(to_right,transparent,color-mix(in_oklab,var(--color-glow)_45%,transparent),transparent)]"
        />
        <div className="[&>section]:mt-6">
          <Companions plant={plant} zone={zone} />
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/garden?tab=companions" className="gg-btn-ghost text-sm">
            Check good neighbors for your whole garden
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </>
  );
}
