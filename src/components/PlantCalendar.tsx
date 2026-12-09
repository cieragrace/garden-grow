import { plantingWindows, type MonthName, type Plant } from "@/data/plants";
import { frostDatesForZone } from "@/lib/zones";

/** Calendar order (mirrors the dataset's internal month list). */
const MONTHS: readonly MonthName[] = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

interface PlantCalendarProps {
  plant: Plant;
  zone: number;
  /**
   * Whether `zone` was an explicit, in-range request. When false, the calendar
   * is shown "for reference" with an inline note (the requested zone falls
   * outside this plant's recommended zones).
   */
  zoneInRange?: boolean;
}

/** Format a plant's zone array as a compact range, e.g. "5–10". */
function formatZones(zones: number[]): string {
  if (zones.length === 0) return "—";
  const min = Math.min(...zones);
  const max = Math.max(...zones);
  return min === max ? `${min}` : `${min}–${max}`;
}

function formatRange(start: string | null, end: string | null): string | null {
  if (!start || !end) return null;
  return start === end ? start : `${start} – ${end}`;
}

const idx = (m: MonthName) => MONTHS.indexOf(m);
const wrap = (i: number) => ((i % 12) + 12) % 12;

/**
 * Month-index segments covered by an inclusive start→end window, split in
 * two when it wraps past December (e.g. Nov – Jan).
 */
function segments(start: number, end: number): [number, number][] {
  return end >= start
    ? [[start, end]]
    : [
        [start, 11],
        [0, end],
      ];
}

/**
 * "mid-Apr" / "late Jan (rare)" → fractional month position (0–12) for the
 * frost markers. Returns null when the string doesn't parse.
 */
function frostPosition(label: string | null): number | null {
  if (!label) return null;
  const m = label.match(/(early|mid|late)-(\w{3})/i);
  if (!m) return null;
  const month = MONTHS.indexOf(m[2] as MonthName);
  if (month < 0) return null;
  const part = m[1].toLowerCase();
  return month + (part === "early" ? 0.2 : part === "mid" ? 0.5 : 0.8);
}

/**
 * Approximate harvest window, derived (not stored): the plant-out window
 * shifted by the crop's days-to-maturity range. Null when the dataset has no
 * day counts for it (perennials, flowers without a range).
 */
function harvestWindow(
  plant: Plant,
  plantOutStart: MonthName | null,
  plantOutEnd: MonthName | null,
): { start: number; end: number; label: string } | null {
  if (!plantOutStart || !plantOutEnd) return null;
  const nums = plant.growingDuration.match(/\d+/g)?.map(Number) ?? [];
  if (nums.length === 0) return null;
  const minDays = nums[0];
  const maxDays = nums[1] ?? nums[0];
  const start = wrap(idx(plantOutStart) + Math.round(minDays / 30));
  const end = wrap(idx(plantOutEnd) + Math.round(maxDays / 30));
  const label = /bloom/i.test(plant.growingDuration) ? "First bloom" : "Harvest";
  return { start, end, label };
}

type Tone = "indoor" | "sow" | "transplant" | "harvest";

const BAND: Record<Tone, string> = {
  // Indoor starts: hatched lime, "under lights".
  indoor:
    "border border-glow/60 bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--color-glow)_38%,transparent)_0_4px,transparent_4px_8px)] shadow-glow-sm",
  sow: "bg-glow shadow-glow",
  transplant: "bg-leaf shadow-[0_0_14px_-2px_var(--color-leaf)]",
  harvest: "bg-marigold shadow-[0_0_16px_-2px_var(--color-marigold)]",
};

const DOT: Record<Tone, string> = {
  indoor: "border border-glow/70 bg-glow/30",
  sow: "bg-glow shadow-glow-sm",
  transplant: "bg-leaf",
  harvest: "bg-marigold",
};

interface Row {
  tone: Tone;
  label: string;
  hint: string;
  start: MonthName | null;
  end: MonthName | null;
}

export default function PlantCalendar({
  plant,
  zone,
  zoneInRange = true,
}: PlantCalendarProps) {
  const w = plantingWindows(plant, zone);
  const outOfRange = !zoneInRange;
  const frost = frostDatesForZone(zone);
  const lastFrostAt = frostPosition(frost.lastFrost);
  const firstFrostAt = frostPosition(frost.firstFrost);

  const rows: Row[] = [
    {
      tone: "indoor",
      label: "Start indoors",
      hint: "Sow in trays on a sunny sill or under lights.",
      start: w.indoorStart,
      end: w.indoorEnd,
    },
    {
      tone: "transplant",
      label: "Transplant out",
      hint: "Harden off, then move young plants to the garden.",
      start: w.seedlingStart,
      end: w.seedlingEnd,
    },
    {
      tone: "sow",
      label: "Sow outdoors",
      hint: "Plant directly into prepared garden soil.",
      start: w.outdoorStart,
      end: w.outdoorEnd,
    },
  ];

  const plantOutStart = w.seedlingStart ?? w.outdoorStart;
  const plantOutEnd = w.seedlingEnd ?? w.outdoorEnd;
  const harvest = harvestWindow(plant, plantOutStart, plantOutEnd);
  if (harvest) {
    rows.push({
      tone: "harvest",
      label: harvest.label,
      hint: `Roughly ${plant.growingDuration} after planting out (approx.).`,
      start: MONTHS[harvest.start],
      end: MONTHS[harvest.end],
    });
  }

  const visible = rows.filter((r) => formatRange(r.start, r.end) !== null);

  const markers = [
    lastFrostAt != null
      ? { at: lastFrostAt, label: `Last frost ~${frost.lastFrost}`, tone: "text-lavender border-lavender/70" }
      : null,
    firstFrostAt != null
      ? { at: firstFrostAt, label: `First frost ~${frost.firstFrost}`, tone: "text-marigold border-marigold/70" }
      : null,
  ].filter((m): m is NonNullable<typeof m> => m !== null);

  return (
    <section
      aria-labelledby="calendar-heading"
      className="gg-card relative overflow-hidden p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-leaf">
            Season
          </p>
          <h2 id="calendar-heading" className="mt-1 text-2xl sm:text-3xl">
            Planting calendar for Zone <span className="gg-glow">{zone}</span>
          </h2>
        </div>
        <p className="text-sm text-text-muted">
          {frost.lastFrost ? (
            <>
              Last frost ~
              <span className="font-medium text-mist">{frost.lastFrost}</span>
              {" · "}first ~
              <span className="font-medium text-mist">{frost.firstFrost}</span>
            </>
          ) : (
            <>Essentially frost-free — plant year-round.</>
          )}
        </p>
      </div>

      {outOfRange ? (
        <p
          role="note"
          className="mt-4 flex items-start gap-2 rounded-lg border border-marigold/40 bg-marigold/10 px-3 py-2 text-sm text-mist"
        >
          <span aria-hidden="true" className="text-marigold">●</span>
          <span>
            {plant.name} is best in zones {formatZones(plant.zones)} — calendar
            shown for reference.
          </span>
        </p>
      ) : null}

      {visible.length === 0 ? (
        <p className="mt-5 text-sm text-text-muted">
          No standard planting window data for this crop. Follow your seed
          packet and local last-frost date.
        </p>
      ) : (
        <div className="mt-6">
          {/* Month ruler (shares the track column with the rows). */}
          <div className="grid grid-cols-1 sm:grid-cols-[9.5rem_1fr] sm:gap-x-4">
            <div className="hidden sm:block" />
            <div className="relative grid grid-cols-12 pb-2 text-center text-[0.7rem] font-medium uppercase tracking-wider text-text-dim">
              {MONTHS.map((m) => (
                <span key={m}>
                  <span className="sm:hidden">{m[0]}</span>
                  <span className="hidden sm:inline">{m}</span>
                </span>
              ))}
            </div>
          </div>

          <ul className="flex flex-col gap-3">
            {visible.map((row) => {
              const range = formatRange(row.start, row.end)!;
              const segs = segments(idx(row.start!), idx(row.end!));
              return (
                <li
                  key={row.label}
                  className="grid grid-cols-1 gap-1.5 sm:grid-cols-[9.5rem_1fr] sm:items-center sm:gap-x-4"
                >
                  <div className="flex items-baseline justify-between gap-2 sm:block">
                    <p className="flex items-center gap-2 text-sm font-medium text-mist">
                      <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[row.tone]}`} />
                      {row.label}
                    </p>
                    <p className="text-xs text-text-muted sm:mt-0.5 sm:pl-[1.125rem]">
                      {range}
                    </p>
                  </div>

                  <div
                    className="relative h-8 overflow-hidden rounded-md border border-border/70 bg-surface-sunken"
                    title={`${row.label}: ${range}. ${row.hint}`}
                    aria-hidden="true"
                  >
                    {/* Month cells */}
                    <div className="absolute inset-0 grid grid-cols-12">
                      {MONTHS.map((m, i) => (
                        <span
                          key={m}
                          className={`border-r border-border/40 last:border-r-0 ${i % 2 ? "bg-night/30" : ""}`}
                        />
                      ))}
                    </div>
                    {/* Window bands */}
                    {segs.map(([s, e]) => (
                      <span
                        key={`${s}-${e}`}
                        className={`absolute inset-y-1.5 rounded-sm ${BAND[row.tone]}`}
                        style={{
                          left: `calc(${(s / 12) * 100}% + 3px)`,
                          width: `calc(${((e - s + 1) / 12) * 100}% - 6px)`,
                        }}
                      />
                    ))}
                    {/* Frost markers */}
                    {markers.map((mk) => (
                      <span
                        key={mk.label}
                        className={`absolute inset-y-0 border-l-2 border-dashed ${mk.tone}`}
                        style={{ left: `${(mk.at / 12) * 100}%` }}
                      />
                    ))}
                  </div>
                  <p className="sr-only">{row.hint}</p>
                </li>
              );
            })}
          </ul>

          {/* Legend */}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/60 pt-4 text-xs text-text-muted sm:pl-[10.5rem]">
            {markers.map((mk) => (
              <span key={mk.label} className="flex items-center gap-2">
                <span aria-hidden="true" className={`h-3.5 border-l-2 border-dashed ${mk.tone}`} />
                {mk.label}
              </span>
            ))}
            {harvest ? (
              <span className="text-text-dim">
                {harvest.label} window estimated from days to maturity.
              </span>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
