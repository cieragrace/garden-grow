"use client";

/**
 * BedDesigner — a to-scale raised-bed layout tool (Garden hub "Bed Layout" tab).
 *
 * The planner answers four questions at a glance:
 *   1. What can grow here?  BedPlantPalette ranks plants by the user's zone.
 *   2. Good neighbors?      Friend pairs glow lime (tiles, threads, Bed health).
 *   3. Keep apart?          Foe pairs are split by the engine and drawn as
 *                           coleus dashed links + a loud Bed health card.
 *   4. Room?                Every plant shows its footprint; the bed shows a
 *                           space meter and overflow spills in marigold.
 *
 * Geometry lives in lib/bedLayout.ts (pure). The diagram renders the returned
 * placements to scale as glowing discs on dark soil in a cedar frame. On wide
 * screens a long bed is drawn landscape (length across) — purely a display
 * transpose; the engine still packs across the bed's width.
 *
 * Colors come from globals.css tokens (Tailwind fill-/stroke- utilities and
 * CSS variables). `.gg-bed-*` print rules turn it into a light paper sheet.
 */

import { useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "next/navigation";
import {
  layoutBed,
  parseSpacingInches,
  type BedItem,
  type BedLayout,
  type BedVerdict,
} from "@/lib/bedLayout";
import { plants as ALL_PLANTS, getPlantById, maturityDays } from "@/data/plants";
import { useGarden } from "@/lib/useGarden";
import { useLastZone } from "@/lib/useLastZone";
import { areFoes, areFriends } from "@/lib/companions";
import { readBedPlan, writeBedPlan } from "@/lib/bedPlan";
import VeggieIcon from "@/components/VeggieIcon";
import BedPlantPalette from "@/components/BedPlantPalette";
import BedHealth, { SpaceMeter, foeGap, type FoeStatus } from "@/components/BedHealth";

/* ------------------------------------------------------------------------- *
 * Constants
 * ------------------------------------------------------------------------- */

const INCHES_PER_FOOT = 12;

/** Quick-pick bed presets, in FEET (width × length). */
const PRESETS: { label: string; widthFt: number; lengthFt: number }[] = [
  { label: "4 × 4", widthFt: 4, lengthFt: 4 },
  { label: "4 × 8", widthFt: 4, lengthFt: 8 },
  { label: "3 × 6", widthFt: 3, lengthFt: 6 },
];

/** Diagram sizing bounds (px, before the SVG scales to its container). */
const DIAGRAM_MAX_W = 640;
const DIAGRAM_MAX_H = 560;
const DIAGRAM_PAD = 38; // room for dimension labels + frame around the bed
/** Visual thickness of the cedar frame, in px (outside the to-scale soil). */
const FRAME_PX = 14;
/** Clear px gap between the bed frame and the "won't fit" spill shelf. */
const SPILL_GAP_PX = FRAME_PX + 12;

/** Season time-lapse: one full run takes this long whatever the season length. */
const TIMELAPSE_MS = 7000;
/** Beat held on the last day (everything harvest-ready) before settling. */
const TIMELAPSE_HOLD_MS = 900;
/** prefers-reduced-motion: the season steps in this many discrete jumps. */
const TIMELAPSE_REDUCED_STAGES = 5;

/** Verdict → tone + friendly copy. */
const VERDICT_COPY: Record<
  BedVerdict,
  { label: string; tone: string; line: (overflow: number) => string }
> = {
  roomy: {
    label: "Roomy",
    tone: "text-glow-soft",
    line: () => "Roomy. Plenty of space to spread out.",
  },
  snug: {
    label: "Snug",
    tone: "text-friend",
    line: () => "Snug. A comfortable, well-used bed.",
  },
  cramped: {
    label: "Cramped",
    tone: "text-space",
    line: () => "Cramped. Give them a little more room.",
  },
  overcrowded: {
    label: "Overcrowded",
    tone: "text-space",
    line: (overflow) =>
      overflow > 0
        ? `Overcrowded. ${overflow} plant${overflow === 1 ? "" : "s"} won't fit.`
        : "Overcrowded. Not enough room for all of these.",
  },
};

/* ------------------------------------------------------------------------- *
 * Component
 * ------------------------------------------------------------------------- */

type QtyMap = Record<string, number>;

/** Unordered pairs among ids that satisfy `rel`. */
function pairsWhere(ids: string[], rel: (a: string, b: string) => boolean): [string, string][] {
  const out: [string, string][] = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      if (rel(ids[i], ids[j])) out.push([ids[i], ids[j]]);
    }
  }
  return out;
}

/** Footprint per plant, parsed once (the probe runs ~1 layout per plant). */
const SPACING_BY_ID: ReadonlyMap<string, number> = new Map(
  ALL_PLANTS.map((p) => [p.id, parseSpacingInches(p.rowSpacing)]),
);

/** Settle delay for the "won't fit" probe behind the size inputs. */
const PROBE_DEBOUNCE_MS = 150;

/** Trailing-edge debounce of a value (initial value is used immediately). */
function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (Object.is(settled, value)) return;
    const t = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms, settled]);
  return settled;
}

/** Run the engine for a qty map (shared by the live layout and "won't fit" probes). */
function layoutFor(widthFt: number, lengthFt: number, qty: QtyMap): BedLayout {
  const rows = ALL_PLANTS.filter((p) => (qty[p.id] ?? 0) > 0);
  const items: BedItem[] = rows.map((p) => ({
    plantId: p.id,
    spacingIn: SPACING_BY_ID.get(p.id) ?? parseSpacingInches(p.rowSpacing),
    qty: qty[p.id],
  }));
  const foePairs = pairsWhere(rows.map((p) => p.id), areFoes);
  return layoutBed(
    { widthIn: widthFt * INCHES_PER_FOOT, lengthIn: lengthFt * INCHES_PER_FOOT },
    items,
    { foePairs },
  );
}

/** True at the `sm` breakpoint and up (client only; the hub mounts us post-hydration). */
function useWide(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(min-width: 640px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 640px)").matches,
    () => true,
  );
}

export default function BedDesigner() {
  const { saved } = useGarden();
  const lastZone = useLastZone();
  const zone = lastZone?.zone ?? null;
  const wide = useWide();

  // A shared link (?w=4&l=8&p=tomato:2,basil:4) beats the persisted plan on
  // first render so "copy link to my plan" opens the exact same bed for the
  // recipient; afterwards the plan is user-owned local state as usual.
  const searchParams = useSearchParams();
  const urlPlan = useMemo(() => parseUrlPlan(searchParams), [searchParams]);

  // Bed dimensions, in FEET. Restored from URL plan, then persisted plan.
  const [widthFt, setWidthFt] = useState(() => {
    if (urlPlan) return urlPlan.widthFt;
    const stored = readBedPlan();
    return stored ? clampFt(stored.widthFt) : 4;
  });
  const [lengthFt, setLengthFt] = useState(() => {
    if (urlPlan) return urlPlan.lengthFt;
    const stored = readBedPlan();
    return stored ? clampFt(stored.lengthFt) : 8;
  });

  // Plant quantities, keyed by plant id. Restored from the persisted plan when
  // one exists (even an intentionally-emptied one); otherwise INTENTIONALLY
  // seeded from `saved` once on mount (lazy initializer). After that, qty is
  // user-owned local state and deliberately does NOT track later changes to
  // `saved`; the "Add my saved plants" button is the explicit opt-in.
  const [qty, setQty] = useState<QtyMap>(() => {
    if (urlPlan) return urlPlan.qty;
    const stored = readBedPlan();
    if (stored) return stored.qty;
    const seed: QtyMap = {};
    for (const id of saved) seed[id] = 1;
    return seed;
  });

  // Share feedback for the copy-link button.
  const [copied, setCopied] = useState(false);

  // Season view: null = mature footprint (the spacing-planning view). A number
  // = "day N of the season": circles shrink toward seedlings and regrow.
  // While the time-lapse plays this is fractional (smooth growth per frame).
  const [seasonDay, setSeasonDay] = useState<number | null>(null);
  // Time-lapse: we remember WHICH layout is playing, so any plan change (plants
  // or bed size → new layout object) stops playback with no extra bookkeeping.
  const [playLayout, setPlayLayout] = useState<BedLayout | null>(null);
  const [timelapseDone, setTimelapseDone] = useState(false);
  // Coarse screen-reader status (start / pause / end only, never per frame).
  const [seasonStatus, setSeasonStatus] = useState("");
  const playFromRef = useRef(0);

  // Free-typing drafts for the size inputs: the committed feet update live
  // whenever the draft parses in-range; clamping happens only on blur.
  const [widthDraft, setWidthDraft] = useState<string | null>(null);
  const [lengthDraft, setLengthDraft] = useState<string | null>(null);

  // Write-through persistence: the tuned plan survives refresh/tab close.
  useEffect(() => {
    writeBedPlan({ widthFt, lengthFt, qty });
  }, [widthFt, lengthFt, qty]);

  /** Plants currently in the plan, in dataset order, with resolved spacing. */
  const planRows = useMemo(
    () =>
      ALL_PLANTS.filter((p) => (qty[p.id] ?? 0) > 0).map((plant) => ({
        plant,
        count: qty[plant.id],
        // Footprint diameter = ROW spacing (the room a mature plant needs).
        spacingIn: parseSpacingInches(plant.rowSpacing),
      })),
    [qty],
  );
  const planIds = useMemo(() => planRows.map((r) => r.plant.id), [planRows]);

  const foePairs = useMemo(() => pairsWhere(planIds, areFoes), [planIds]);
  const friendPairs = useMemo(() => pairsWhere(planIds, areFriends), [planIds]);

  const layout = useMemo(() => layoutFor(widthFt, lengthFt, qty), [widthFt, lengthFt, qty]);

  /** How far the layout managed to split each foe pair. */
  const foeStatus = useMemo<FoeStatus[]>(
    () => foePairs.map(([a, b]) => ({ a, b, gapIn: foeGap(layout, a, b) })),
    [foePairs, layout],
  );

  /** Plants for which ONE more instance would push something off the bed.
   *  The probe (one layout per palette plant) runs off DEBOUNCED size inputs
   *  and a DEFERRED plan, so typing a size or tapping tiles never blocks on
   *  it; the settled result is identical to probing the live values. */
  const probeWidthFt = useDebounced(widthFt, PROBE_DEBOUNCE_MS);
  const probeLengthFt = useDebounced(lengthFt, PROBE_DEBOUNCE_MS);
  const probeQty = useDeferredValue(qty);
  const wontFit = useMemo(() => {
    const base =
      probeWidthFt === widthFt && probeLengthFt === lengthFt && probeQty === qty
        ? layout
        : layoutFor(probeWidthFt, probeLengthFt, probeQty);
    const wIn = probeWidthFt * INCHES_PER_FOOT;
    const lIn = probeLengthFt * INCHES_PER_FOOT;
    const out = new Set<string>();
    for (const p of ALL_PLANTS) {
      // A footprint bigger than the bed always overflows (engine guarantee),
      // so skip the full layout for it.
      const d = SPACING_BY_ID.get(p.id) ?? 0;
      if (d > wIn || d > lIn) {
        out.add(p.id);
        continue;
      }
      const probe = layoutFor(probeWidthFt, probeLengthFt, {
        ...probeQty,
        [p.id]: (probeQty[p.id] ?? 0) + 1,
      });
      if (probe.overflow > base.overflow) out.add(p.id);
    }
    return out;
    // `layout` is only reused when it was built from the exact probe inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [probeWidthFt, probeLengthFt, probeQty]);

  const hasPlants = planRows.length > 0;

  /** Per-plant maturity (days) + season length for the scrubber. */
  const maturityById = useMemo(() => {
    const m = new Map<string, number>();
    for (const { plant } of planRows) m.set(plant.id, maturityDays(plant));
    return m;
  }, [planRows]);
  const seasonMax = useMemo(
    () => Math.max(30, ...[...maturityById.values()]),
    [maturityById],
  );
  const readyCount = useMemo(() => {
    if (seasonDay === null) return 0;
    let n = 0;
    for (const { plant, count } of planRows) {
      if (seasonDay >= (maturityById.get(plant.id) ?? 60)) n += count;
    }
    return n;
  }, [seasonDay, planRows, maturityById]);
  /** Whole day for the slider + caption (playback state is fractional). */
  const shownDay = seasonDay === null ? null : Math.min(Math.round(seasonDay), seasonMax);

  /* --- Season time-lapse ------------------------------------------------- */

  const playing = playLayout !== null && playLayout === layout;

  // Drives seasonDay from wall-clock time (not frame count) so a run always
  // lasts TIMELAPSE_MS. Cleanup cancels the frame + the end-of-run hold, which
  // covers pause, scrubbing, plan changes and unmount alike.
  useEffect(() => {
    if (!playing) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now() - (playFromRef.current / seasonMax) * TIMELAPSE_MS;
    let raf = 0;
    let hold = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / TIMELAPSE_MS);
      if (t >= 1) {
        // Last day: everything is harvest-ready. Hold a beat, then settle on
        // the full-grown planning view (also what a print afterwards shows).
        setSeasonDay(seasonMax);
        hold = window.setTimeout(() => {
          setSeasonDay(null);
          setPlayLayout(null);
          setTimelapseDone(true);
          setSeasonStatus(`Season time-lapse finished. Full grown on day ${seasonMax}.`);
        }, TIMELAPSE_HOLD_MS);
        return;
      }
      const eased = reduced
        ? Math.floor(t * TIMELAPSE_REDUCED_STAGES) / TIMELAPSE_REDUCED_STAGES
        : t;
      setSeasonDay(eased * seasonMax);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(hold);
    };
  }, [playing, seasonMax]);

  /** Stop playback where it is, snapping to a whole day for the scrubber. */
  function stopTimelapse() {
    setPlayLayout(null);
    setSeasonDay((d) => (d === null ? null : Math.round(d)));
  }

  function toggleTimelapse() {
    if (playing) {
      stopTimelapse();
      setSeasonStatus(`Season time-lapse paused on day ${shownDay ?? seasonMax}.`);
      return;
    }
    // Resume from a mid-season spot; otherwise start from seed.
    const from = seasonDay !== null && seasonDay < seasonMax ? Math.min(seasonDay, seasonMax) : 0;
    playFromRef.current = from;
    setSeasonDay(from);
    setTimelapseDone(false);
    setPlayLayout(layout);
    setSeasonStatus("Season time-lapse playing.");
  }

  /* --- Mutators ---------------------------------------------------------- */

  function bump(id: string, delta: number) {
    setQty((prev) => {
      const next = { ...prev };
      const v = (next[id] ?? 0) + delta;
      if (v <= 0) delete next[id];
      else next[id] = Math.min(v, 99);
      return next;
    });
  }

  function addFromSaved() {
    setQty((prev) => {
      const next = { ...prev };
      for (const id of saved) if (!next[id]) next[id] = 1;
      return next;
    });
  }

  const savedNotYetAdded = saved.filter((id) => (qty[id] ?? 0) === 0);

  /** Copy a link that reopens this exact plan (bed size + quantities). */
  async function copyShareLink() {
    const params = new URLSearchParams();
    params.set("tab", "bed");
    params.set("w", String(widthFt));
    params.set("l", String(lengthFt));
    const p = planRows.map((r) => `${r.plant.id}:${r.count}`).join(",");
    if (p) params.set("p", p);
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/garden?${params.toString()}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (permissions/insecure context): quietly skip.
    }
  }

  const sizeInput = (
    label: string,
    draft: string | null,
    value: number,
    setDraft: (v: string | null) => void,
    setValue: (v: number) => void,
  ) => (
    <label className="flex-1">
      <span className="block text-xs font-medium text-text-muted">{label} (ft)</span>
      <input
        type="number"
        min={1}
        max={20}
        step={1}
        value={draft ?? String(value)}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          const n = Number(raw);
          if (raw !== "" && Number.isFinite(n) && n >= 1 && n <= 20) setValue(Math.round(n));
        }}
        onBlur={() => {
          if (draft !== null) {
            setValue(clampFt(Number(draft)));
            setDraft(null);
          }
        }}
        className="gg-input mt-1 py-2 tabular-nums"
      />
    </label>
  );

  /* --- Render ------------------------------------------------------------ */

  return (
    <div>
      <p className="text-sm text-text-muted">
        Size your raised bed, pick plants that grow in your zone and get along,
        and see to scale how many will comfortably fit.
      </p>

      {/* Mobile order: size → bed → in-bed list → palette. On lg the controls
          stack in the left column and the bed spans the right. */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr]">
        {/* ---------------- Bed size ---------------- */}
        <fieldset className="gg-card p-5 lg:col-start-1 lg:row-start-1">
          <legend className="sr-only">Bed size</legend>
          <p aria-hidden="true" className="font-display text-lg text-text">
            Bed size
          </p>
          <div className="mt-2 flex items-end gap-3">
            {sizeInput("Width", widthDraft, widthFt, setWidthDraft, setWidthFt)}
            <span aria-hidden="true" className="pb-2.5 text-text-dim">
              ×
            </span>
            {sizeInput("Length", lengthDraft, lengthFt, setLengthDraft, setLengthFt)}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESETS.map((p) => {
              const active = p.widthFt === widthFt && p.lengthFt === lengthFt;
              return (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setWidthFt(p.widthFt);
                    setLengthFt(p.lengthFt);
                    setWidthDraft(null);
                    setLengthDraft(null);
                  }}
                  className={`gg-chip cursor-pointer transition-colors ${
                    active
                      ? "gg-glow-edge bg-surface-raised text-glow-soft"
                      : "hover:border-leaf/50 hover:text-text"
                  }`}
                >
                  {p.label} ft
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* ---------------- Diagram column ---------------- */}
        {/* #bed-print-area: printing this tab outputs just the plan (see
            globals.css @media print) as a light, nursery-ready sheet. */}
        <div
          id="bed-print-area"
          className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-span-3 lg:row-start-1"
        >
          {/* Print-only masthead + shopping list. */}
          <div className="hidden print:block">
            <h2 className="font-display text-2xl">Garden Grow: bed plan</h2>
            <p className="text-sm">
              {widthFt} × {lengthFt} ft bed{zone != null ? ` · Zone ${zone}` : ""}
            </p>
            <ul className="mt-2 text-sm">
              {planRows.map((r) => (
                <li key={r.plant.id}>
                  {r.count}× {r.plant.name} (needs {r.spacingIn}&Prime;)
                </li>
              ))}
            </ul>
          </div>

          <BedReadout
            widthFt={widthFt}
            lengthFt={lengthFt}
            zone={zone}
            layout={layout}
            hasPlants={hasPlants}
          />

          {hasPlants ? (
            <div className="gg-card px-5 py-3 print:hidden">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <label htmlFor="season-scrubber" className="text-sm font-medium text-text">
                  Season view
                </label>
                <button
                  type="button"
                  onClick={toggleTimelapse}
                  className="gg-btn ml-auto min-w-[9.5rem] px-4 py-2 text-sm sm:order-last sm:ml-0"
                >
                  {playing ? "❚❚ Pause" : timelapseDone && seasonDay === null ? "↻ Replay" : "▶ Play season"}
                </button>
                <div className="flex min-w-48 flex-1 basis-full items-center gap-3 sm:basis-0">
                  <span aria-hidden="true" className="text-sm">
                    🌱
                  </span>
                  <input
                    id="season-scrubber"
                    type="range"
                    min={0}
                    max={seasonMax}
                    step={1}
                    value={shownDay ?? seasonMax}
                    onChange={(e) => {
                      // Grabbing the scrubber takes over from the time-lapse.
                      const v = Number(e.target.value);
                      setPlayLayout(null);
                      setSeasonStatus("");
                      setSeasonDay(v >= seasonMax ? null : v);
                    }}
                    className="min-w-0 flex-1 accent-glow"
                    aria-valuetext={shownDay === null ? "Full grown" : `Day ${shownDay} of ${seasonMax}`}
                  />
                  <span aria-hidden="true" className="text-sm">
                    🌻
                  </span>
                </div>
              </div>
              {/* Updates every day of playback, so it is NOT a live region:
                  the scrubber announces itself via aria-valuetext, and the
                  time-lapse announces start / pause / end below. */}
              <p className="mt-1 text-xs tabular-nums text-text-muted">
                {shownDay === null
                  ? `Full grown (day ${seasonMax}). Press play or drag back to watch the season unfold.`
                  : `Day ${shownDay}: ${readyCount}/${layout.requested} plants ready to harvest (gold rings). Dashed rings show each full-grown footprint.`}
              </p>
              <p className="sr-only" role="status" aria-live="polite">
                {/* A plan change stops playback silently: drop the stale "playing". */}
                {playLayout !== null && !playing ? "" : seasonStatus}
              </p>
            </div>
          ) : null}

          <BedDiagram
            layout={layout}
            seasonDay={seasonDay}
            playing={playing}
            maturityById={maturityById}
            foeStatus={foeStatus}
            landscape={wide && lengthFt > widthFt}
            empty={!hasPlants}
          />
          {hasPlants ? <Legend /> : null}
          {hasPlants ? (
            <BedHealth layout={layout} friendPairs={friendPairs} foes={foeStatus} />
          ) : null}
          {hasPlants ? (
            <div className="flex flex-wrap gap-2 print:hidden">
              <button type="button" onClick={copyShareLink} className="gg-btn-ghost py-2 text-sm">
                {copied ? "✓ Link copied" : "🔗 Copy link to this plan"}
              </button>
              <button
                type="button"
                onClick={() => {
                  // Never print a moving frame: a running time-lapse settles
                  // on full grown first (a manual scrub position is kept).
                  if (playing) {
                    flushSync(() => {
                      setPlayLayout(null);
                      setSeasonDay(null);
                      setSeasonStatus("");
                    });
                  }
                  window.print();
                }}
                className="gg-btn-ghost py-2 text-sm"
              >
                🖨️ Print plan
              </button>
            </div>
          ) : null}
        </div>

        {/* ---------------- In your bed ---------------- */}
        <section
          aria-labelledby="bed-plants-heading"
          className="gg-card p-5 lg:col-start-1 lg:row-start-2"
        >
          <h2 id="bed-plants-heading" className="text-lg">
            In your bed
          </h2>
          {planRows.length === 0 ? (
            <p className="mt-2 text-sm text-text-muted">
              Nothing planted yet. Tap a plant in the palette below to start.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {planRows.map(({ plant, count, spacingIn }) => {
                const foe = planIds.some((id) => id !== plant.id && areFoes(plant.id, id));
                const friend = planIds.some((id) => id !== plant.id && areFriends(plant.id, id));
                const over = layout.placements.filter((p) => p.plantId === plant.id && !p.fits).length;
                return (
                  <li
                    key={plant.id}
                    className={`flex items-center gap-3 rounded-lg border bg-surface-sunken/80 px-3 py-2 ${
                      foe ? "border-foe/50" : "border-border"
                    }`}
                  >
                    <span aria-hidden="true" className="inline-flex">
                      <VeggieIcon emoji={plant.emoji} name={plant.name} size={26} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-medium text-text">
                        <span className="truncate">{plant.name}</span>
                        {friend ? (
                          <span className="text-xs text-friend" title="Has a good neighbor in the bed">
                            ♥<span className="sr-only"> has a good neighbor</span>
                          </span>
                        ) : null}
                        {foe ? (
                          <span className="text-xs font-bold text-coleus-soft" title="Clashes with a bedmate">
                            ✕<span className="sr-only"> clashes with a bedmate</span>
                          </span>
                        ) : null}
                      </span>
                      <span className="block text-xs text-text-dim">
                        needs <span className="text-space">{spacingIn}&Prime;</span>
                        {over > 0 ? (
                          <span className="font-semibold text-space"> · {over} won&apos;t fit</span>
                        ) : null}
                      </span>
                    </span>
                    <QtyStepper
                      name={plant.name}
                      count={count}
                      onDec={() => bump(plant.id, -1)}
                      onInc={() => bump(plant.id, +1)}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ---------------- Plant palette ---------------- */}
        <div className="lg:col-start-1 lg:row-start-3 lg:self-start">
          <BedPlantPalette
            qty={qty}
            zone={zone}
            wontFit={wontFit}
            savedToAdd={savedNotYetAdded.length}
            onAdd={(id) => bump(id, +1)}
            onAddSaved={addFromSaved}
          />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------- *
 * Readout (headline + space meter)
 * ------------------------------------------------------------------------- */

function BedReadout({
  widthFt,
  lengthFt,
  zone,
  layout,
  hasPlants,
}: {
  widthFt: number;
  lengthFt: number;
  zone: number | null;
  layout: BedLayout;
  hasPlants: boolean;
}) {
  const copy = VERDICT_COPY[layout.verdict];
  const pct = Math.round(layout.areaUsedPct);
  return (
    <div className="gg-card p-5" aria-live="polite">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-muted">
        <span className="font-medium text-text">
          Your {widthFt} × {lengthFt} ft bed
        </span>
        {zone != null ? <span className="gg-chip px-2 py-0 text-xs text-leaf">Zone {zone}</span> : null}
        {hasPlants ? (
          <>
            <span aria-hidden="true">·</span>
            <span>
              {layout.placed}/{layout.requested} plants fit
            </span>
          </>
        ) : null}
      </p>
      {hasPlants ? (
        <>
          <p className={`mt-1 font-display text-xl ${copy.tone}`}>{copy.line(layout.overflow)}</p>
          <div className="mt-3 flex items-center gap-3">
            <SpaceMeter pct={pct} overflow={layout.overflow} className="flex-1" />
            <span
              className={`whitespace-nowrap text-right text-xs font-semibold tabular-nums ${
                layout.overflow > 0 || pct > 85 ? "text-space" : "text-text-muted"
              }`}
            >
              {pct}% space used
            </span>
          </div>
        </>
      ) : (
        <p className="mt-1 font-display text-xl text-glow-soft">
          An empty bed, ready to plant.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------- *
 * To-scale SVG diagram
 * ------------------------------------------------------------------------- */

/** A hover/tap-focused plant's companion thread to a related neighbor. */
type Thread = {
  toKey: string;
  toPlantId: string;
  kind: "friend" | "foe";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

function placementKey(p: { plantId: string; instance: number }): string {
  return `${p.plantId}-${p.instance}`;
}

/** Quadratic-curve path between two px points, bowed slightly sideways. */
function arcPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const off = Math.min(24, len * 0.18);
  const cx = (x1 + x2) / 2 - (dy / len) * off;
  const cy = (y1 + y2) / 2 + (dx / len) * off;
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

/** Darker / lighter cedar for plank shading, derived from the token. */
const CEDAR_DARK = "color-mix(in oklab, var(--color-cedar) 55%, var(--color-night))";
const CEDAR_LIGHT = "color-mix(in oklab, var(--color-cedar) 80%, var(--color-mist))";

function BedDiagram({
  layout,
  seasonDay,
  playing,
  maturityById,
  foeStatus,
  landscape,
  empty,
}: {
  layout: BedLayout;
  /** Null = mature view; a number = "day N" of the season simulation. */
  seasonDay: number | null;
  /** Time-lapse running: radii are driven per frame, so CSS easing is off. */
  playing: boolean;
  maturityById: Map<string, number>;
  foeStatus: FoeStatus[];
  /** Draw the bed's LENGTH across the screen (display transpose only). */
  landscape: boolean;
  empty: boolean;
}) {
  const { bedWidthIn, bedLengthIn } = layout;

  /** Engine coords (inches; x across width, y down length) → display inches. */
  const disp = (xIn: number, yIn: number): [number, number] =>
    landscape ? [yIn, xIn] : [xIn, yIn];

  // Content extent includes the overflow shelf the engine parks past the far
  // end (and any oversize plant wider than the bed), so the spill zone is
  // visible instead of clipped. Overflow is pushed a fixed px gap clear of the
  // cedar frame so a "won't fit" disc never overlaps the bed.
  const rawPlacements = layout.placements;
  const overflowing = rawPlacements.some((p) => !p.fits);
  const extent = (ps: readonly { xIn: number; yIn: number; diameterIn: number }[]) => ({
    acrossIn: Math.max(bedWidthIn, ...ps.map((p) => p.xIn + p.diameterIn / 2)),
    lenIn: Math.max(bedLengthIn, ...ps.map((p) => p.yIn + p.diameterIn / 2 + 4)),
  });
  const scaleFor = (acrossIn: number, lenIn: number) => {
    const [w, h] = disp(acrossIn, lenIn);
    return Math.min(DIAGRAM_MAX_W / Math.max(w, 1), DIAGRAM_MAX_H / Math.max(h, 1));
  };
  const raw = extent(rawPlacements);
  const spillGapIn = overflowing ? SPILL_GAP_PX / scaleFor(raw.acrossIn, raw.lenIn) : 0;
  const placements = overflowing
    ? rawPlacements.map((p) => (p.fits ? p : { ...p, yIn: p.yIn + spillGapIn }))
    : rawPlacements;
  const { acrossIn: contentAcrossIn, lenIn: contentLenIn } = extent(placements);

  // Hover (desktop) or tap (touch) focuses a plant: its disc highlights,
  // companion threads draw to neighbors, and the inspector card fills in.
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const focus = placements.find((p) => placementKey(p) === focusKey) ?? null;

  /** Threads from the focused plant to the NEAREST instance of each related
   *  species (nearest only, so a bed of 8 carrots isn't spaghetti). */
  const threads = useMemo<Thread[]>(() => {
    if (!focus) return [];
    const best = new Map<string, { t: Thread; d2: number }>();
    for (const q of placements) {
      if (q.plantId === focus.plantId) continue;
      const kind = areFoes(focus.plantId, q.plantId)
        ? ("foe" as const)
        : areFriends(focus.plantId, q.plantId)
          ? ("friend" as const)
          : null;
      if (!kind) continue;
      const d2 = (q.xIn - focus.xIn) ** 2 + (q.yIn - focus.yIn) ** 2;
      const cur = best.get(q.plantId);
      if (!cur || d2 < cur.d2) {
        best.set(q.plantId, {
          d2,
          t: { toKey: placementKey(q), toPlantId: q.plantId, kind, x1: focus.xIn, y1: focus.yIn, x2: q.xIn, y2: q.yIn },
        });
      }
    }
    return [...best.values()].map((v) => v.t);
  }, [focus, placements]);

  /** Always-on foe links: closest in-bed instances of each foe pair. */
  const foeLinks = useMemo(() => {
    const out: { key: string; a: (typeof placements)[number]; b: (typeof placements)[number] }[] = [];
    for (const { a, b } of foeStatus) {
      let best: { a: (typeof placements)[number]; b: (typeof placements)[number]; d: number } | null = null;
      for (const pa of placements) {
        if (pa.plantId !== a || !pa.fits) continue;
        for (const pb of placements) {
          if (pb.plantId !== b || !pb.fits) continue;
          const d = Math.hypot(pa.xIn - pb.xIn, pa.yIn - pb.yIn);
          if (!best || d < best.d) best = { a: pa, b: pb, d };
        }
      }
      if (best) out.push({ key: `${a}|${b}`, a: best.a, b: best.b });
    }
    return out;
  }, [foeStatus, placements]);

  const foeIds = useMemo(() => {
    const s = new Set<string>();
    for (const { a, b } of foeStatus) {
      s.add(a);
      s.add(b);
    }
    return s;
  }, [foeStatus]);

  const [bedWIn, bedHIn] = disp(bedWidthIn, bedLengthIn);
  const [contentWIn, contentHIn] = disp(contentAcrossIn, contentLenIn);

  // Uniform px-per-inch scale fitting the bed (plus any spill) in the panel.
  const scale = scaleFor(contentAcrossIn, contentLenIn);
  const bedW = bedWIn * scale;
  const bedH = bedHIn * scale;
  const contentW = contentWIn * scale;
  const contentH = contentHIn * scale;
  const svgW = Math.max(bedW, contentW) + DIAGRAM_PAD * 2;
  const svgH = Math.max(bedH, contentH) + DIAGRAM_PAD * 2 + (overflowing && !landscape ? 22 : 0);

  // Foot gridlines (display axes).
  const ftPx = INCHES_PER_FOOT * scale;
  const acrossFt = bedWIn / INCHES_PER_FOOT;
  const downFt = bedHIn / INCHES_PER_FOOT;
  const vLines: number[] = [];
  for (let f = 1; f < acrossFt; f++) vLines.push(f);
  const hLines: number[] = [];
  for (let f = 1; f < downFt; f++) hLines.push(f);

  const targetKeys = new Set(threads.map((t) => t.toKey));
  const px = (xIn: number, yIn: number) => {
    const [x, y] = disp(xIn, yIn);
    return [x * scale, y * scale] as const;
  };

  // Plank geometry: [x, y, w, h, vertical?]
  const planks: [number, number, number, number, boolean][] = [
    [-FRAME_PX, -FRAME_PX, FRAME_PX, bedH + FRAME_PX * 2, true],
    [bedW, -FRAME_PX, FRAME_PX, bedH + FRAME_PX * 2, true],
    [-FRAME_PX, -FRAME_PX, bedW + FRAME_PX * 2, FRAME_PX, false],
    [-FRAME_PX, bedH, bedW + FRAME_PX * 2, FRAME_PX, false],
  ];

  return (
    <div className="flex flex-col gap-3">
      {empty ? null : <BedInspector focus={focus} threads={threads} />}
      <div
        className={`gg-bed-stage relative overflow-x-auto rounded-xl border border-border p-3 sm:p-4 ${
          playing ? "is-playing" : ""
        }`}
      >
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          width="100%"
          className="gg-bed-svg"
          style={{ maxWidth: svgW, height: "auto", display: "block", margin: "0 auto" }}
          role="img"
          aria-label={
            empty
              ? `Empty ${formatFt(bedWidthIn / 12)} by ${formatFt(bedLengthIn / 12)} foot bed.`
              : `To-scale diagram of a ${formatFt(bedWidthIn / 12)} by ${formatFt(bedLengthIn / 12)} foot bed with ${layout.placed} of ${layout.requested} plants placed${layout.overflow ? `; ${layout.overflow} won't fit` : ""}${foeStatus.length ? `; ${foeStatus.length} pair${foeStatus.length === 1 ? "" : "s"} to keep apart` : ""}.`
          }
          onClick={() => setFocusKey(null)}
        >
          <defs>
            {/* Dark loam with a deterministic speckle (no randomness). */}
            <pattern id="gg-soil" patternUnits="userSpaceOnUse" width={34} height={34}>
              <rect width={34} height={34} style={{ fill: "color-mix(in oklab, var(--color-cedar) 14%, var(--color-night))" }} />
              <circle cx={5} cy={7} r={1.4} className="fill-cedar" opacity={0.28} />
              <circle cx={19} cy={4} r={0.9} className="fill-fern" opacity={0.16} />
              <circle cx={27} cy={19} r={1.6} className="fill-night" opacity={0.8} />
              <circle cx={11} cy={24} r={1.1} className="fill-cedar" opacity={0.22} />
              <circle cx={17} cy={15} r={0.7} className="fill-mist" opacity={0.14} />
              <circle cx={30} cy={30} r={1} className="fill-cedar" opacity={0.2} />
              <circle cx={3} cy={30} r={0.6} className="fill-glow" opacity={0.22} />
            </pattern>
            <radialGradient id="gg-soil-vignette" cx="50%" cy="45%" r="75%">
              <stop offset="55%" style={{ stopColor: "var(--color-night)", stopOpacity: 0 }} />
              <stop offset="100%" style={{ stopColor: "var(--color-night)", stopOpacity: 0.75 }} />
            </radialGradient>
            <linearGradient id="gg-plank-h" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: CEDAR_LIGHT }} />
              <stop offset="55%" style={{ stopColor: "var(--color-cedar)" }} />
              <stop offset="100%" style={{ stopColor: CEDAR_DARK }} />
            </linearGradient>
            <linearGradient id="gg-plank-v" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" style={{ stopColor: CEDAR_LIGHT }} />
              <stop offset="55%" style={{ stopColor: "var(--color-cedar)" }} />
              <stop offset="100%" style={{ stopColor: CEDAR_DARK }} />
            </linearGradient>
            {/* Plant disc: lit canopy center fading to deep forest. */}
            <radialGradient id="gg-disc" cx="42%" cy="38%" r="70%">
              <stop offset="0%" style={{ stopColor: "color-mix(in oklab, var(--color-leaf) 42%, var(--color-forest))" }} />
              <stop offset="70%" style={{ stopColor: "var(--color-canopy)" }} />
              <stop offset="100%" style={{ stopColor: "var(--color-forest)" }} />
            </radialGradient>
            <radialGradient id="gg-disc-over" cx="42%" cy="38%" r="70%">
              <stop offset="0%" style={{ stopColor: "color-mix(in oklab, var(--color-marigold) 34%, var(--color-forest))" }} />
              <stop offset="100%" style={{ stopColor: "color-mix(in oklab, var(--color-marigold) 12%, var(--color-night))" }} />
            </radialGradient>
            <filter id="gg-glow-f" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3.2" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="gg-blur-f" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.2" />
            </filter>
          </defs>

          <g transform={`translate(${DIAGRAM_PAD} ${DIAGRAM_PAD})`}>
            {/* Overflow spill zone: where plants that don't fit hang off the bed. */}
            {overflowing ? (
              <g className="gg-bed-spill">
                <rect
                  x={landscape ? bedW + FRAME_PX + 2 : -FRAME_PX}
                  y={landscape ? -FRAME_PX : bedH + FRAME_PX + 2}
                  width={landscape ? contentW - bedW : contentW + FRAME_PX * 2}
                  height={landscape ? contentH + FRAME_PX * 2 : contentH - bedH}
                  rx={10}
                  className="fill-space/[0.07] stroke-space/70"
                  strokeWidth={1.5}
                  strokeDasharray="6 5"
                />
              </g>
            ) : null}

            {/* Soil (exactly to scale), then a vignette for depth. */}
            <rect x={0} y={0} width={bedW} height={bedH} fill="url(#gg-soil)" className="gg-bed-soil" />
            <rect x={0} y={0} width={bedW} height={bedH} fill="url(#gg-soil-vignette)" className="gg-bed-vignette" pointerEvents="none" />

            {/* Foot grid: a soft blurred lime glow under a crisp hairline,
                with glowing nodes on intersections (the inspo's light grid). */}
            <g pointerEvents="none">
              <g className="gg-bed-grid-glow" filter="url(#gg-blur-f)">
                {vLines.map((f) => (
                  <line key={`gv${f}`} x1={f * ftPx} y1={0} x2={f * ftPx} y2={bedH} className="stroke-glow" strokeWidth={3} opacity={0.22} />
                ))}
                {hLines.map((f) => (
                  <line key={`gh${f}`} x1={0} y1={f * ftPx} x2={bedW} y2={f * ftPx} className="stroke-glow" strokeWidth={3} opacity={0.22} />
                ))}
              </g>
              <g className="gg-bed-grid-line">
                {vLines.map((f) => (
                  <line key={`v${f}`} x1={f * ftPx} y1={0} x2={f * ftPx} y2={bedH} className="stroke-glow" strokeWidth={0.8} opacity={0.4} />
                ))}
                {hLines.map((f) => (
                  <line key={`h${f}`} x1={0} y1={f * ftPx} x2={bedW} y2={f * ftPx} className="stroke-glow" strokeWidth={0.8} opacity={0.4} />
                ))}
              </g>
              <g className="gg-bed-node" filter="url(#gg-glow-f)">
                {vLines.flatMap((fx) =>
                  hLines.map((fy) => (
                    <circle key={`n${fx}-${fy}`} cx={fx * ftPx} cy={fy * ftPx} r={1.8} className="fill-glow-soft" opacity={0.85} />
                  )),
                )}
              </g>
            </g>

            {/* Cedar frame, drawn OUTSIDE the soil so the inside stays to
                scale. Wood-grain lines + darker corner posts. */}
            <g className="gg-bed-frame">
              {planks.map(([x, y, w, h, vert], i) => (
                <g key={i}>
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={3}
                    fill={`url(#gg-plank-${vert ? "v" : "h"})`}
                    className="gg-bed-plank"
                    style={{ stroke: CEDAR_DARK }}
                    strokeWidth={1}
                  />
                  {[0.32, 0.62].map((t) =>
                    vert ? (
                      <line key={t} x1={x + w * t} y1={y + 6} x2={x + w * t} y2={y + h - 6} className="gg-bed-grain stroke-night" strokeWidth={0.6} opacity={0.28} />
                    ) : (
                      <line key={t} x1={x + 6} y1={y + h * t} x2={x + w - 6} y2={y + h * t} className="gg-bed-grain stroke-night" strokeWidth={0.6} opacity={0.28} />
                    ),
                  )}
                </g>
              ))}
              {[
                [-FRAME_PX, -FRAME_PX],
                [bedW, -FRAME_PX],
                [-FRAME_PX, bedH],
                [bedW, bedH],
              ].map(([x, y]) => (
                <rect key={`${x},${y}`} x={x} y={y} width={FRAME_PX} height={FRAME_PX} rx={2.5} className="gg-bed-post" style={{ fill: CEDAR_DARK }} />
              ))}
            </g>

            {/* Always-on foe links: coleus dashes with a ✕ at the midpoint. */}
            {foeLinks.map(({ key, a, b }) => {
              const [x1, y1] = px(a.xIn, a.yIn);
              const [x2, y2] = px(b.xIn, b.yIn);
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;
              return (
                <g key={key} className="gg-bed-foelink" opacity={focus ? 0.35 : 1} pointerEvents="none">
                  <line x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-foe" strokeWidth={6} opacity={0.18} filter="url(#gg-blur-f)" />
                  <line x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-coleus-soft" strokeWidth={2} strokeDasharray="7 6" strokeLinecap="round" />
                  <circle cx={mx} cy={my} r={9} className="fill-night stroke-foe" strokeWidth={2} />
                  <path d={`M ${mx - 3.5} ${my - 3.5} L ${mx + 3.5} ${my + 3.5} M ${mx + 3.5} ${my - 3.5} L ${mx - 3.5} ${my + 3.5}`} className="stroke-coleus-soft" strokeWidth={2} strokeLinecap="round" />
                </g>
              );
            })}

            {/* Plant footprints. Each spot's position lives in a CSS transform
                so layout reflows GLIDE (.gg-bed-spot); content sprouts in on
                mount (.gg-bed-pop, staggered). Stable keys = no re-pop. */}
            {placements.map((p, i) => {
              const [cx, cy] = px(p.xIn, p.yIn);
              const r = (p.diameterIn / 2) * scale;
              const plant = getPlantById(p.plantId);
              const key = placementKey(p);
              const isFocus = key === focusKey;
              const isTarget = targetKeys.has(key);

              // Season growth: sqrt eases fast early growth; floor keeps
              // seedlings visible. Ready plants get a gold harvest ring.
              const maturity = maturityById.get(p.plantId) ?? 60;
              const growth =
                seasonDay === null ? 1 : Math.max(0.12, Math.sqrt(Math.min(1, seasonDay / maturity)));
              const drawnR = Math.max(4, r * growth);
              const ready = seasonDay !== null && seasonDay >= maturity;
              const iconSize = Math.max(8, Math.min(drawnR * 1.1, 60));
              const hasFoe = foeIds.has(p.plantId) && p.fits;

              const ring = isFocus
                ? "stroke-glow-soft"
                : ready
                  ? "stroke-marigold"
                  : p.fits
                    ? "stroke-glow/75"
                    : "stroke-space";
              const ringW = isFocus || isTarget ? 3 : ready ? 3 : p.fits ? 1.5 : 2;

              return (
                <g
                  key={key}
                  className="gg-bed-spot"
                  style={{ transform: `translate(${cx}px, ${cy}px)`, cursor: "pointer" }}
                  onMouseEnter={() => setFocusKey(key)}
                  onMouseLeave={() => setFocusKey((cur) => (cur === key ? null : cur))}
                  onClick={(e) => {
                    // Tap-to-inspect on touch; tap again (or the soil) to clear.
                    e.stopPropagation();
                    setFocusKey((cur) => (cur === key ? null : key));
                  }}
                >
                  <title>
                    {`${plant?.name ?? p.plantId}: needs ${p.diameterIn}″${p.fits ? "" : " (won't fit)"}${hasFoe ? " (has a foe in this bed)" : ""}`}
                  </title>
                  <g className="gg-bed-pop" style={{ animationDelay: `${Math.min(i * 45, 600)}ms` }}>
                    {/* Ghost of the full-grown footprint while mid-season. */}
                    {growth < 1 ? (
                      <circle r={Math.max(r, 4)} fill="none" className="gg-bed-ghost stroke-mist" opacity={0.35} strokeWidth={1} strokeDasharray="3 5" />
                    ) : null}
                    {/* Soft outer halo: lime for fits, marigold for harvest-ready. */}
                    {p.fits && drawnR > 6 ? (
                      <circle
                        className={`gg-bed-halo gg-bed-circle ${ready ? "stroke-marigold" : "stroke-glow"}`}
                        r={drawnR}
                        fill="none"
                        strokeWidth={isFocus || isTarget ? 7 : 4}
                        opacity={isFocus || isTarget ? 0.55 : ready ? 0.5 : 0.22}
                        filter="url(#gg-blur-f)"
                      />
                    ) : null}
                    <circle
                      className={`gg-bed-disc gg-bed-circle ${p.fits ? "" : "is-over"} ${ring}`}
                      r={drawnR}
                      fill={p.fits ? "url(#gg-disc)" : "url(#gg-disc-over)"}
                      fillOpacity={p.fits ? 0.96 : 0.8}
                      strokeWidth={ringW}
                      strokeDasharray={p.fits ? undefined : "5 4"}
                    />
                    {plant ? (
                      <foreignObject
                        x={-iconSize / 2}
                        y={-iconSize / 2}
                        width={iconSize}
                        height={iconSize}
                        style={{ overflow: "visible", pointerEvents: "none", opacity: p.fits ? 1 : 0.7 }}
                      >
                        <div style={{ width: iconSize, height: iconSize, display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <VeggieIcon emoji={plant.emoji} name={plant.name} size={iconSize} />
                        </div>
                      </foreignObject>
                    ) : null}
                    {/* Foe flag on the disc rim (only when there's room to read it). */}
                    {hasFoe && drawnR >= 12 ? (
                      <g transform={`translate(${drawnR * 0.7} ${-drawnR * 0.7})`} className="gg-bed-foeflag">
                        <circle r={6.5} className="fill-foe stroke-night" strokeWidth={1.5} />
                        <path d="M -2.4 -2.4 L 2.4 2.4 M 2.4 -2.4 L -2.4 2.4" className="stroke-mist" strokeWidth={1.6} strokeLinecap="round" />
                      </g>
                    ) : null}
                  </g>
                </g>
              );
            })}

            {/* Focus threads (above the discs so short hops stay visible): lime glowing arcs to friends, coleus dashes to foes. */}
            {threads.map((t) => {
              const [x1, y1] = px(t.x1, t.y1);
              const [x2, y2] = px(t.x2, t.y2);
              const friend = t.kind === "friend";
              return (
                <path
                  key={t.toKey}
                  className={`gg-bed-thread ${friend ? "stroke-friend" : "stroke-coleus-soft"}`}
                  d={arcPath(x1, y1, x2, y2)}
                  fill="none"
                  strokeWidth={friend ? 2.5 : 2.5}
                  strokeDasharray={friend ? undefined : "6 5"}
                  strokeLinecap="round"
                  filter={friend ? "url(#gg-glow-f)" : undefined}
                  pointerEvents="none"
                />
              );
            })}

            {/* Spill label sits on top so discs can't hide it. */}
            {overflowing ? (
              <text
                x={landscape ? bedW + FRAME_PX + 2 + (contentW - bedW) / 2 : bedW / 2}
                y={landscape ? -FRAME_PX - 8 : contentH + FRAME_PX + 20}
                textAnchor="middle"
                fontSize={12}
                fontWeight={700}
                className="gg-bed-spill-label fill-space"
              >
                {`Won't fit · ${layout.overflow}`}
              </text>
            ) : null}

            {empty ? (
              <text x={bedW / 2} y={bedH / 2} textAnchor="middle" fontSize={14} className="fill-fern" opacity={0.8}>
                Tap a plant in the palette to plant it here
              </text>
            ) : null}
          </g>

          {/* Dimension labels */}
          <text x={DIAGRAM_PAD + bedW / 2} y={16} textAnchor="middle" fontSize={13} fontWeight={600} className="gg-bed-dim fill-fern">
            {formatFt(acrossFt)} ft
          </text>
          <text
            x={13}
            y={DIAGRAM_PAD + bedH / 2}
            textAnchor="middle"
            fontSize={13}
            fontWeight={600}
            className="gg-bed-dim fill-fern"
            transform={`rotate(-90 13 ${DIAGRAM_PAD + bedH / 2})`}
          >
            {formatFt(downFt)} ft
          </text>
        </svg>
      </div>
    </div>
  );
}

/**
 * BedInspector: the readout for the hovered/tapped plant (identity, footprint,
 * harvest time, bedmates it loves or clashes with). A fixed card, not a
 * floating tooltip, so it works identically for mouse and touch.
 */
function BedInspector({
  focus,
  threads,
}: {
  focus: { plantId: string; diameterIn: number; fits: boolean } | null;
  threads: Thread[];
}) {
  const plant = focus ? getPlantById(focus.plantId) : undefined;

  if (!focus || !plant) {
    return (
      <p className="flex min-h-11 items-center rounded-lg border border-dashed border-border px-3 py-2 text-xs text-text-dim print:hidden">
        Hover or tap a plant in the bed to see its neighbors.
      </p>
    );
  }

  const namesFor = (kind: "friend" | "foe") => [
    ...new Set(
      threads.filter((t) => t.kind === kind).map((t) => getPlantById(t.toPlantId)?.name ?? t.toPlantId),
    ),
  ];
  const friendNames = namesFor("friend");
  const foeNames = namesFor("foe");

  return (
    <div
      className="gg-glow-edge flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border bg-surface-raised px-3 py-2 text-xs text-text print:hidden"
      aria-live="polite"
    >
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
        <VeggieIcon emoji={plant.emoji} name={plant.name} size={22} />
        {plant.name}
      </span>
      <span className="text-text-muted">
        needs <span className="text-space">{focus.diameterIn}&Prime;</span>
      </span>
      <span className="text-text-muted">harvest in {plant.growingDuration}</span>
      {friendNames.length > 0 ? (
        <span className="text-friend">♥ Good neighbor to {friendNames.join(", ")}</span>
      ) : null}
      {foeNames.length > 0 ? (
        <span className="font-semibold text-coleus-soft">✕ Keep apart from {foeNames.join(", ")}</span>
      ) : null}
      {!focus.fits ? <span className="font-semibold text-space">Won&apos;t fit in the bed</span> : null}
    </div>
  );
}

/* ------------------------------------------------------------------------- *
 * Legend, stepper
 * ------------------------------------------------------------------------- */

function Legend() {
  const item = "inline-flex items-center gap-2";
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-text-muted">
      <span className={item}>
        <span aria-hidden="true" className="gg-bed-swatch-fit" />
        Fits (its full footprint)
      </span>
      <span className={item}>
        <span aria-hidden="true" className="gg-bed-swatch-friend" />
        <span className="text-friend">Good neighbors</span> (glowing thread)
      </span>
      <span className={item}>
        <span aria-hidden="true" className="gg-bed-swatch-foe" />
        <span className="text-coleus-soft">Keep apart</span> (rose dashes)
      </span>
      <span className={item}>
        <span aria-hidden="true" className="gg-bed-swatch-space" />
        <span className="text-space">Needs room</span> (won&apos;t fit)
      </span>
      <span className={item}>
        <span aria-hidden="true" className="gg-bed-swatch-ready" />
        Ready to harvest
      </span>
    </div>
  );
}

function QtyStepper({
  name,
  count,
  onDec,
  onInc,
}: {
  name: string;
  count: number;
  onDec: () => void;
  onInc: () => void;
}) {
  const btn =
    "inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface-raised/60 text-text-muted transition-colors hover:border-glow/60 hover:text-glow";
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" onClick={onDec} aria-label={`Remove one ${name}`} className={btn}>
        <span aria-hidden="true" className="text-base leading-none">−</span>
      </button>
      <span className="w-6 text-center text-sm font-semibold tabular-nums text-text" aria-label={`${count} ${name}`}>
        {count}
      </span>
      <button type="button" onClick={onInc} aria-label={`Add one ${name}`} className={btn}>
        <span aria-hidden="true" className="text-base leading-none">＋</span>
      </button>
    </span>
  );
}

/* ------------------------------------------------------------------------- *
 * Helpers
 * ------------------------------------------------------------------------- */

/** Clamp a feet value to the sensible 1–20 range (bad input floors to 1). */
function clampFt(v: number): number {
  if (!Number.isFinite(v) || v < 1) return 1;
  return Math.min(Math.round(v), 20);
}

/**
 * Parse a shared bed plan out of the URL (?w=4&l=8&p=tomato:2,basil:4).
 * Returns null when the URL carries no plan at all; unknown plant ids and
 * bad quantities are dropped, dimensions are clamped like the inputs.
 */
function parseUrlPlan(params: {
  get(name: string): string | null;
}): { widthFt: number; lengthFt: number; qty: QtyMap } | null {
  const w = params.get("w");
  const l = params.get("l");
  const p = params.get("p");
  if (w === null && l === null && p === null) return null;

  const qty: QtyMap = {};
  if (p) {
    for (const part of p.split(",")) {
      const [id, n] = part.split(":");
      const count = parseInt(n ?? "", 10);
      if (id && getPlantById(id) && Number.isFinite(count) && count > 0) {
        qty[id] = Math.min(count, 99);
      }
    }
  }
  return {
    widthFt: clampFt(Number(w ?? 4)),
    lengthFt: clampFt(Number(l ?? 8)),
    qty,
  };
}

/** Render a foot count, dropping a trailing ".0" for whole numbers. */
function formatFt(ft: number): string {
  return Number.isInteger(ft) ? String(ft) : ft.toFixed(1);
}
