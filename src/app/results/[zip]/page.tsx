import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { frostDatesForZone, isValidZip, zoneForZip } from "@/lib/zones";
import { plantsForZone } from "@/data/plants";
import ZipForm from "@/components/ZipForm";
import RememberZone from "./RememberZone";
import ResultsGrid from "./ResultsGrid";
import SavedDock from "./SavedDock";

interface PageProps {
  params: Promise<{ zip: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { zip } = await params;
  // Garbage ZIPs must 404 (see the page component) — don't emit indexable
  // "What to grow in xyz" metadata for them.
  if (!isValidZip(zip)) notFound();
  return {
    title: `What to grow in ${zip}`,
    description: `Your USDA hardiness zone for ZIP ${zip} and the vegetables and herbs that grow best there.`,
  };
}

/** Small snowflake / leaf glyphs for the frost stats (decorative). */
function FrostIcon({ kind }: { kind: "last" | "first" }) {
  return kind === "last" ? (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11M9 4l3 2 3-2M9 20l3-2 3 2" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15ZM5 19l7-7" />
    </svg>
  );
}

/**
 * Server-rendered results: the zone and the full plant grid ship as real HTML
 * so crawlers, link previews, and AI answers see the page's actual content.
 * Zone resolution happens here on the server — API-refined when reachable
 * (with the short timeout in zones.ts), bundled zip3 fallback otherwise.
 */
export default async function ResultsPage({ params }: PageProps) {
  const { zip } = await params;

  // A malformed ZIP is a not-found, not a page: returning 200 here used to
  // create indexable soft-404s for any garbage URL. The segment's
  // not-found.tsx renders the friendly try-again UI with a real 404 status.
  if (!isValidZip(zip)) notFound();

  // Non-null: zoneForZip only returns null for invalid zips, checked above.
  const zone = (await zoneForZip(zip))!;
  const plants = plantsForZone(zone.zone);
  const isFallback = zone.source === "fallback";
  const frost = frostDatesForZone(zone.zone);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-32 pt-8 sm:px-6 sm:pt-10">
      <RememberZone zip={zip} zone={zone.zone} />

      <nav aria-label="Breadcrumb" className="mb-4 text-sm">
        <Link href="/" className="text-text-muted no-underline hover:text-glow-soft">
          Home
        </Link>
        <span className="mx-2 text-text-dim" aria-hidden="true">/</span>
        <span className="text-mist" aria-current="page">
          ZIP {zip} · Zone {zone.zone}
        </span>
      </nav>

      <header className="gg-card relative overflow-hidden p-6 sm:p-8">
        {/* A pool of grow light behind the badge + a faint soil grid. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-28 h-80 w-80 rounded-full bg-glow/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(to_right,color-mix(in_oklab,var(--color-glow)_10%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklab,var(--color-glow)_10%,transparent)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:linear-gradient(to_top,black,transparent)]"
        />

        <div className="relative grid grid-cols-[auto_1fr] items-center gap-x-5 gap-y-5 sm:gap-x-7 lg:grid-cols-[auto_1fr_auto]">
          {/* Zone badge */}
          <div
            className="relative flex h-20 w-20 shrink-0 flex-col items-center justify-center self-start rounded-full border border-glow/50 bg-night/80 shadow-glow sm:h-32 sm:w-32 sm:self-center"
            aria-hidden="true"
          >
            <span className="absolute inset-1.5 rounded-full sm:inset-2 border border-dashed border-glow/25" />
            <span className="text-[0.55rem] font-semibold uppercase tracking-[0.25em] text-fern sm:text-[0.65rem]">
              Zone
            </span>
            <span className="gg-glow font-display text-5xl leading-none sm:text-7xl">
              {zone.zone}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-sm font-medium text-text-muted">
              ZIP <span className="tabular-nums text-mist">{zip}</span> is in
            </p>
            <h1 className="mt-1 text-3xl leading-tight sm:text-4xl md:text-5xl">
              USDA <span className="text-glow-soft">{zone.label}</span>
            </h1>

            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Zone at a glance">
              {frost.lastFrost ? (
                <>
                  <li className="gg-chip text-mist">
                    <span className="text-lavender"><FrostIcon kind="last" /></span>
                    Last frost ~{frost.lastFrost}
                  </li>
                  <li className="gg-chip text-mist">
                    <span className="text-marigold"><FrostIcon kind="first" /></span>
                    First frost ~{frost.firstFrost}
                  </li>
                </>
              ) : (
                <li className="gg-chip text-mist">
                  <span className="text-marigold"><FrostIcon kind="first" /></span>
                  Essentially frost-free
                </li>
              )}
              <li className="gg-chip border-glow/40 text-glow-soft">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-glow shadow-glow-sm" />
                {plants.length} crop{plants.length === 1 ? "" : "s"} thrive here
              </li>
            </ul>

            {isFallback ? (
              <p className="mt-3 max-w-md text-sm text-text-muted">
                We couldn&apos;t reach the live zone service, so this is our best
                offline estimate. It&apos;s close enough to start planning —
                double-check against your local last-frost date.
              </p>
            ) : null}
          </div>

          {/* ZIP changer tucked into a disclosure so the zone stays the hero. */}
          <details className="group/zip col-span-2 lg:col-span-1 lg:w-72 lg:self-start">
            <summary className="gg-btn-ghost cursor-pointer list-none text-sm [&::-webkit-details-marker]:hidden">
              Different ZIP?
              <span aria-hidden="true" className="transition-transform group-open/zip:rotate-180">
                ▾
              </span>
            </summary>
            <div className="mt-3">
              <ZipForm initialZip={zip} layout="stacked" ctaLabel="Change" />
            </div>
          </details>
        </div>
      </header>

      <section className="mt-12" aria-labelledby="plants-heading">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <h2 id="plants-heading" className="text-3xl">
              What you can grow
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Tap <span className="font-semibold text-glow-soft">Save</span>{" "}
              on anything you&apos;d like to grow, then lay it out in a bed.
            </p>
          </div>
          <Link
            href="/garden"
            className="text-sm font-medium text-leaf no-underline hover:text-glow-soft"
          >
            Go to My Garden →
          </Link>
        </div>

        {plants.length === 0 ? (
          <div className="gg-card mt-6 p-8 text-center">
            <p className="text-text-muted">
              We don&apos;t have crop matches for this zone yet. Try a nearby
              ZIP, or{" "}
              <Link href="/" className="font-medium text-leaf hover:underline">
                start over
              </Link>
              .
            </p>
          </div>
        ) : (
          <ResultsGrid plants={plants} zone={zone.zone} />
        )}
      </section>

      <SavedDock />
    </div>
  );
}
