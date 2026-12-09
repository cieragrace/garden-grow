"use client";

/**
 * BedPlantPalette — the Bed Designer's visual, searchable plant picker.
 *
 * Every tile answers the four planning questions before you click:
 *   1. Can it grow here?   Zone-suited plants come first; the rest are dimmed
 *                          and flagged "Not suited to Zone X".
 *   2. Good neighbors?     Live badge vs. what is ALREADY in the bed (friend = glow).
 *   3. Clashes?            Live badge for foes already in the bed (foe = coleus).
 *   4. Room?               Footprint ("needs 18″") and "won't fit" (space = marigold).
 *
 * Pure UI: the parent owns quantities and computes which plants won't fit.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { plants as ALL_PLANTS, type Plant, type PlantCategory } from "@/data/plants";
import { parseSpacingInches } from "@/lib/bedLayout";
import { areFoes, areFriends } from "@/lib/companions";
import VeggieIcon from "@/components/VeggieIcon";

const CATEGORIES: ("All" | PlantCategory)[] = [
  "All",
  "Vegetable",
  "Leafy Green",
  "Root",
  "Legume",
  "Herb",
];

/** "A", "A & B", "A, B & 2 more" — compact for small tiles. */
function shortList(names: string[]): string {
  if (names.length <= 2) return names.join(" & ");
  return `${names.slice(0, 2).join(", ")} & ${names.length - 2} more`;
}

export default function BedPlantPalette({
  qty,
  zone,
  wontFit,
  savedToAdd,
  onAdd,
  onAddSaved,
}: {
  qty: Record<string, number>;
  /** The remembered USDA zone, or null when the user hasn't set a ZIP yet. */
  zone: number | null;
  /** Plant ids for which one more instance would not fit in the bed. */
  wontFit: Set<string>;
  /** Saved (My Garden) plants not yet in the bed. */
  savedToAdd: number;
  onAdd: (id: string) => void;
  onAddSaved: () => void;
}) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>("All");

  const bedIds = useMemo(
    () => ALL_PLANTS.filter((p) => (qty[p.id] ?? 0) > 0).map((p) => p.id),
    [qty],
  );

  /** Zone-matched plants first, then the rest; each group in dataset order. */
  const { suited, unsuited } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (p: Plant) =>
      (cat === "All" || p.category === cat) &&
      (q === "" ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q));
    const visible = ALL_PLANTS.filter(match);
    if (zone == null) return { suited: visible, unsuited: [] as Plant[] };
    const z = Math.min(zone, 11); // matchableZone: tropical zones share zone 11
    return {
      suited: visible.filter((p) => p.zones.includes(z)),
      unsuited: visible.filter((p) => !p.zones.includes(z)),
    };
  }, [query, cat, zone]);

  const renderTile = (p: Plant, inZone: boolean) => (
    <li key={p.id}>
      <PaletteTile
        plant={p}
        inZone={inZone}
        zone={zone}
        count={qty[p.id] ?? 0}
        wontFit={wontFit.has(p.id)}
        friends={bedIds.filter((id) => id !== p.id && areFriends(p.id, id))}
        foes={bedIds.filter((id) => id !== p.id && areFoes(p.id, id))}
        onAdd={() => onAdd(p.id)}
      />
    </li>
  );

  return (
    <section className="gg-card p-5" aria-labelledby="bed-palette-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="bed-palette-heading" className="text-xl">
          {zone != null ? (
            <>
              What grows in <span className="gg-glow">Zone {zone}</span>
            </>
          ) : (
            "Plant palette"
          )}
        </h2>
        <span className="text-xs text-text-dim">
          {suited.length + unsuited.length} plants
        </span>
      </div>

      {zone == null ? (
        <p className="mt-2 text-sm text-text-muted">
          Showing every plant.{" "}
          <Link href="/" className="font-medium text-leaf underline-offset-2 hover:underline">
            Enter your ZIP
          </Link>{" "}
          to see what grows where you live.
        </p>
      ) : (
        <p className="mt-2 text-sm text-text-muted">
          Tap a plant to drop it in the bed. Badges compare it with what&apos;s
          already planted.
        </p>
      )}

      {savedToAdd > 0 ? (
        <button type="button" onClick={onAddSaved} className="gg-btn-ghost mt-3 w-full py-2 text-sm">
          <span aria-hidden="true">＋</span>
          Add my {savedToAdd} saved plant{savedToAdd === 1 ? "" : "s"}
        </button>
      ) : null}

      <label className="mt-4 block">
        <span className="sr-only">Search plants</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search plants…"
          className="gg-input py-2 text-sm"
        />
      </label>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
        {CATEGORIES.map((c) => {
          const active = c === cat;
          return (
            <button
              key={c}
              type="button"
              aria-pressed={active}
              onClick={() => setCat(c)}
              className={`gg-chip cursor-pointer px-2.5 py-0.5 text-xs transition-colors ${
                active
                  ? "gg-glow-edge bg-surface-raised text-glow-soft"
                  : "hover:border-leaf/50 hover:text-text"
              }`}
            >
              {c}
            </button>
          );
        })}
      </div>

      <div className="gg-bed-palette-scroll mt-4 max-h-[38rem] overflow-y-auto pr-1">
        {suited.length + unsuited.length === 0 ? (
          <p className="py-6 text-center text-sm text-text-dim">
            No plants match &ldquo;{query}&rdquo;.
          </p>
        ) : null}

        {suited.length > 0 ? (
          <>
            {zone != null ? (
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-leaf">
                <span aria-hidden="true">● </span>Grows in Zone {zone}
              </p>
            ) : null}
            <ul className="grid grid-cols-2 gap-2">
              {suited.map((p) => renderTile(p, true))}
            </ul>
          </>
        ) : null}

        {unsuited.length > 0 ? (
          <>
            <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-text-dim">
              Not suited to Zone {zone}
            </p>
            <ul className="grid grid-cols-2 gap-2">
              {unsuited.map((p) => renderTile(p, false))}
            </ul>
          </>
        ) : null}
      </div>
    </section>
  );
}

function PaletteTile({
  plant,
  inZone,
  zone,
  count,
  wontFit,
  friends,
  foes,
  onAdd,
}: {
  plant: Plant;
  inZone: boolean;
  zone: number | null;
  count: number;
  wontFit: boolean;
  friends: string[];
  foes: string[];
  onAdd: () => void;
}) {
  const spacing = parseSpacingInches(plant.rowSpacing);
  const name = (id: string) => ALL_PLANTS.find((p) => p.id === id)?.name ?? id;
  const friendNames = friends.map(name);
  const foeNames = foes.map(name);
  const inBed = count > 0;

  // Full sentence for screen readers; the tile shows the short version.
  const label = [
    `${inBed ? "Add another" : "Add"} ${plant.name}`,
    inBed ? `${count} in bed` : null,
    `needs ${spacing} inches`,
    !inZone && zone != null ? `not suited to zone ${zone}` : null,
    friendNames.length ? `good neighbor to ${friendNames.join(", ")}` : null,
    foeNames.length ? `clashes with ${foeNames.join(", ")}` : null,
    wontFit ? "won't fit in the bed" : null,
  ]
    .filter(Boolean)
    .join(", ");

  // Out-of-zone tiles are dimmed via the BORDER and ICON only; the text keeps
  // full AA contrast (dimming the whole tile dropped captions to ~2.3:1).
  const dimmed = !inZone;
  const edge = foeNames.length
    ? dimmed
      ? "border-foe/35"
      : "border-foe/60"
    : friendNames.length
      ? dimmed
        ? "border-friend/25"
        : "border-friend/45"
      : dimmed
        ? "border-border/50"
        : "border-border";

  return (
    <button
      type="button"
      onClick={onAdd}
      aria-label={label}
      className={`group relative flex h-full w-full flex-col rounded-lg border bg-surface-sunken/80 p-2.5 text-left transition-[border-color,background-color,box-shadow] hover:bg-surface-raised ${edge} ${
        inBed ? "gg-glow-edge" : ""
      }`}
    >
      <span className="flex items-start justify-between gap-1">
        <span
          aria-hidden="true"
          className={`gg-bed-tile-icon inline-flex rounded-full p-1 transition-[opacity,filter] ${
            inBed ? "bg-friend/15" : "bg-canopy/60"
          } ${dimmed ? "opacity-45 grayscale group-hover:opacity-90 group-hover:grayscale-0" : ""}`}
        >
          <VeggieIcon emoji={plant.emoji} name={plant.name} size={30} />
        </span>
        {inBed ? (
          <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold leading-5 text-night">
            ×{count}
          </span>
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border text-text-dim transition-colors group-hover:border-glow/60 group-hover:text-glow"
          >
            ＋
          </span>
        )}
      </span>

      <span className="mt-1.5 truncate text-sm font-semibold text-text">
        {plant.name}
      </span>
      <span className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-text-dim">
        <span>
          needs <span className="text-space">{spacing}&Prime;</span>
        </span>
        {wontFit ? (
          <span className="font-semibold text-space">· won&apos;t fit</span>
        ) : null}
      </span>

      {!inZone && zone != null ? (
        <span className="mt-1 text-[11px] text-text-dim">Not suited to Zone {zone}</span>
      ) : null}

      {friendNames.length > 0 ? (
        <span className="mt-1 text-[11px] leading-snug text-friend">
          <span aria-hidden="true">♥ </span>Good neighbor to {shortList(friendNames)}
        </span>
      ) : null}
      {foeNames.length > 0 ? (
        <span className="mt-1 text-[11px] font-medium leading-snug text-coleus-soft">
          <span aria-hidden="true">✕ </span>Clashes with {shortList(foeNames)}
        </span>
      ) : null}
    </button>
  );
}
