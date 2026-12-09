"use client";

/**
 * BedHealth — the three-part verdict beside the Bed Designer diagram:
 *   Good neighbors  (friendly pairs in the bed)          → friend / glow
 *   Keep apart      (foe pairs + whether layout split them) → foe / coleus
 *   Space           (% used, how many fit, what overflows)  → space / marigold
 *
 * Below the `sm` breakpoint the three boxes collapse into one row of stat
 * chips plus a "Details" toggle, so phones reach "In your bed" sooner. A
 * problem (clash still too close, plants that won't fit) stays visible in
 * the chips. From `sm` up, and in print, the full boxes always show.
 *
 * Pure presentation over the layout result; the only state is that toggle.
 */

import { useState } from "react";

import { getPlantById } from "@/data/plants";
import { pairNote } from "@/lib/companions";
import type { BedLayout } from "@/lib/bedLayout";
import VeggieIcon from "@/components/VeggieIcon";

/** Min edge-to-edge gap (in) between foes for the layout to count as "separated". */
const SEPARATED_GAP_IN = 12;

export type FoeStatus = {
  a: string;
  b: string;
  /** Edge-to-edge gap between the closest in-bed instances, or null if one has no room. */
  gapIn: number | null;
};

/** Closest edge-to-edge gap between two species among placements that fit. */
export function foeGap(layout: BedLayout, a: string, b: string): number | null {
  const pa = layout.placements.filter((p) => p.fits && p.plantId === a);
  const pb = layout.placements.filter((p) => p.fits && p.plantId === b);
  if (pa.length === 0 || pb.length === 0) return null;
  let best = Infinity;
  for (const x of pa) {
    for (const y of pb) {
      const d = Math.hypot(x.xIn - y.xIn, x.yIn - y.yIn) - x.diameterIn / 2 - y.diameterIn / 2;
      best = Math.min(best, d);
    }
  }
  return Math.max(0, best);
}

export function isSeparated(gapIn: number | null): boolean {
  return gapIn === null || gapIn >= SEPARATED_GAP_IN;
}

const nameOf = (id: string) => getPlantById(id)?.name ?? id;

/** Friend pairs grouped by their first plant: Tomato → [Basil, Carrot]. Each
 *  pair is listed once (under whichever plant comes first in bed order). */
function groupPairs(pairs: [string, string][]): [string, string[]][] {
  const m = new Map<string, string[]>();
  for (const [a, b] of pairs) m.set(a, [...(m.get(a) ?? []), b]);
  return [...m];
}

function Icon({ id, size = 20 }: { id: string; size?: number }) {
  const p = getPlantById(id);
  return p ? (
    <span aria-hidden="true" className="inline-flex">
      <VeggieIcon emoji={p.emoji} name={p.name} size={size} />
    </span>
  ) : null;
}

function formatGap(inches: number): string {
  if (inches < 1) return "touching";
  if (inches < 24) return `${Math.round(inches)}″ apart`;
  return `${(inches / 12).toFixed(inches % 12 === 0 ? 0 : 1)} ft apart`;
}

export default function BedHealth({
  layout,
  friendPairs,
  foes,
}: {
  layout: BedLayout;
  friendPairs: [string, string][];
  foes: FoeStatus[];
}) {
  const pct = Math.round(layout.areaUsedPct);
  const overflowById = new Map<string, number>();
  for (const p of layout.placements) {
    if (!p.fits) overflowById.set(p.plantId, (overflowById.get(p.plantId) ?? 0) + 1);
  }
  const close = foes.filter((f) => !isSeparated(f.gapIn)).length;
  // Phones only: whether the full boxes are revealed under the chip row.
  const [open, setOpen] = useState(false);
  const chip = "gg-chip px-2 py-0.5 text-xs";

  return (
    <section
      aria-labelledby="bed-health-heading"
      className="gg-card gg-bed-health px-4 py-3 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="bed-health-heading" className="text-base sm:text-xl">
          Bed health
        </h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="bed-health-details"
          onClick={() => setOpen((v) => !v)}
          className="gg-chip cursor-pointer text-xs transition-colors hover:border-leaf/50 hover:text-text sm:hidden print:hidden"
        >
          {open ? "Hide details" : "Details"}
          <span aria-hidden="true">{open ? "▴" : "▾"}</span>
        </button>
      </div>

      {/* Phone summary: one tight row of chips (the boxes below hold the detail). */}
      <ul className="mt-2 flex flex-wrap gap-1.5 sm:hidden print:hidden">
        <li className={`${chip} border-friend/30 text-friend`}>
          <span aria-hidden="true">♥</span>
          <span>
            <span className="tabular-nums">{friendPairs.length}</span> good{" "}
            {friendPairs.length === 1 ? "pair" : "pairs"}
          </span>
        </li>
        <li
          className={`${chip} ${
            close > 0 ? "border-foe/60 bg-foe/[0.12] font-semibold text-coleus-soft" : ""
          }`}
        >
          <span aria-hidden="true">✕</span>
          <span>
            <span className="tabular-nums">{foes.length}</span>{" "}
            {foes.length === 1 ? "clash" : "clashes"}
            {close > 0 ? ` · ${close} too close` : foes.length > 0 ? " · split" : ""}
          </span>
        </li>
        <li
          className={`${chip} ${
            layout.overflow > 0 ? "border-space/55 bg-space/[0.08] font-semibold text-space" : ""
          }`}
        >
          <span>
            <span className="tabular-nums">{pct}%</span> space
            {layout.overflow > 0 ? ` · ${layout.overflow} won't fit` : ""}
          </span>
        </li>
      </ul>

      <div
        id="bed-health-details"
        className={`mt-3 gap-3 sm:mt-4 sm:grid sm:grid-cols-2 print:grid ${open ? "grid" : "hidden"}`}
      >
        {/* ---- Good neighbors ---- */}
        <div className="rounded-xl border border-friend/30 bg-friend/[0.06] p-4">
          <h3 className="flex items-center gap-2 font-body text-sm font-semibold text-friend">
            <span aria-hidden="true" className="gg-bed-swatch-friend" />
            Good neighbors
            <span className="ml-auto tabular-nums text-text-muted">{friendPairs.length}</span>
          </h3>
          {friendPairs.length === 0 ? (
            <p className="mt-2 text-xs text-text-muted">
              No companion pairs yet. Look for{" "}
              <span className="text-friend">♥ Good neighbor</span> tiles.
            </p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2">
              {groupPairs(friendPairs).map(([id, mates]) => (
                <li key={id} className="flex items-start gap-2 text-sm">
                  <Icon id={id} />
                  <span className="min-w-0">
                    <span className="font-medium text-text">{nameOf(id)}</span>
                    <span className="text-text-muted">
                      {" "}
                      <span aria-hidden="true" className="text-friend">♥</span>
                      <span className="sr-only">is a good neighbor to</span>{" "}
                      {mates.map((m, i) => (
                        <span key={m} title={pairNote(id, m) ?? undefined}>
                          {i > 0 ? ", " : ""}
                          {nameOf(m)}
                        </span>
                      ))}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* ---- Keep apart ---- */}
        <div
          className={`rounded-xl border p-4 ${
            foes.length
              ? "border-foe/60 bg-foe/[0.12] shadow-[0_0_22px_-8px_var(--color-foe)]"
              : "border-border bg-surface-sunken/60"
          }`}
        >
          <h3
            className={`flex items-center gap-2 font-body text-sm font-semibold ${
              foes.length ? "text-coleus-soft" : "text-text-muted"
            }`}
          >
            <span aria-hidden="true" className="gg-bed-swatch-foe" />
            Keep apart
            <span className="ml-auto tabular-nums text-text-muted">{foes.length}</span>
          </h3>
          {foes.length === 0 ? (
            <p className="mt-2 text-xs text-text-muted">
              No clashes. Everything here gets along.
            </p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2">
              {foes.map(({ a, b, gapIn }) => {
                const ok = isSeparated(gapIn);
                return (
                  <li key={`${a}|${b}`} className="text-sm">
                    <span className="flex items-center gap-1.5 text-text">
                      <Icon id={a} />
                      <span className="truncate">{nameOf(a)}</span>
                      <span aria-hidden="true" className="font-bold text-coleus-soft">✕</span>
                      <span className="sr-only">clashes with</span>
                      <Icon id={b} />
                      <span className="truncate">{nameOf(b)}</span>
                    </span>
                    <span
                      className={`mt-0.5 block text-xs ${ok ? "text-text-muted" : "font-semibold text-coleus-soft"}`}
                    >
                      {gapIn === null
                        ? "Separated (one has no room in the bed)"
                        : ok
                          ? `Layout split them: ${formatGap(gapIn)}`
                          : `Still too close: ${formatGap(gapIn)}. Remove one or use a bigger bed.`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {foes.length > 1 && close > 0 ? (
            <p className="mt-2 text-xs font-semibold text-coleus-soft">
              {close} of {foes.length} pairs still share space.
            </p>
          ) : null}
        </div>

        {/* ---- Space ---- */}
        <div
          className={`rounded-xl border p-4 ${
            layout.overflow > 0 ? "border-space/55 bg-space/[0.08]" : "border-border bg-surface-sunken/60"
          } sm:col-span-2`}
        >
          <h3 className="flex items-center gap-2 font-body text-sm font-semibold text-space">
            <span aria-hidden="true" className="gg-bed-swatch-space" />
            Space
            <span className="ml-auto tabular-nums text-text-muted">{pct}%</span>
          </h3>
          <SpaceMeter pct={pct} overflow={layout.overflow} className="mt-2" />
          <p className="mt-2 text-sm text-text">
            <span className="font-semibold tabular-nums">{layout.placed}</span> of{" "}
            <span className="tabular-nums">{layout.requested}</span> plants fit
          </p>
          {layout.overflow > 0 ? (
            <p className="mt-1 text-xs font-semibold text-space">
              Needs room:{" "}
              {[...overflowById].map(([id, n]) => `${n} ${nameOf(id)}`).join(", ")}
              {" "}won&apos;t fit. Remove a few or try a bigger bed.
            </p>
          ) : (
            <p className="mt-1 text-xs text-text-muted">Every plant has its full footprint.</p>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * Space-used bar. Fills glow up to 70%, marigold beyond; >100% shows an
 * overflow notch so "over capacity" reads even though the bar is clamped.
 */
export function SpaceMeter({
  pct,
  overflow,
  className = "",
}: {
  pct: number;
  overflow: number;
  className?: string;
}) {
  const shown = Math.min(100, Math.max(0, pct));
  const hot = overflow > 0 || pct > 85;
  const warm = pct > 70;
  return (
    <div
      role="meter"
      aria-label="Bed space used"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(pct, 100)}
      aria-valuetext={`${pct}% of the bed used${overflow ? `, ${overflow} won't fit` : ""}`}
      className={`gg-bed-meter-track relative h-2.5 overflow-hidden rounded-full ${className}`}
    >
      <div
        className={`gg-bed-meter-fill h-full rounded-full ${hot ? "is-hot" : warm ? "is-warm" : ""}`}
        style={{ width: `${shown}%` }}
      />
    </div>
  );
}
