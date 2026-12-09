"use client";

/**
 * MyPlantsPanel — the saved-plants collection, extracted so it can live inside
 * the unified Garden hub's "My Plants" tab. Renders WITHOUT a page-level
 * wrapper/heading; the hub supplies its own chrome. Cards match the results
 * grid, and the panel points onward to the Bed Layout.
 */

import Link from "next/link";
import { getPlantById } from "@/data/plants";
import { useGarden } from "@/lib/useGarden";
import { clearGarden } from "@/lib/garden";
import { useLastZone } from "@/lib/useLastZone";
import PlantCard from "@/components/PlantCard";
import SaveButton from "@/components/SaveButton";
import VeggieIcon from "@/components/VeggieIcon";
import GrowingSprout from "@/components/GrowingSprout";
import styles from "@/components/specimen.module.css";

export default function MyPlantsPanel() {
  const { saved } = useGarden();
  // Carry the remembered zone into detail links so the calendar stays
  // tailored instead of nagging for a ZIP the app already knows.
  const lastZone = useLastZone();

  const plants = saved
    .map((id) => getPlantById(id))
    .filter((p): p is NonNullable<typeof p> => p != null);

  if (plants.length === 0) {
    const browseHref = lastZone ? `/results/${lastZone.zip}` : "/";
    return (
      <div className="gg-card relative overflow-hidden px-6 py-12 text-center sm:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-10 h-64 w-64 -translate-x-1/2 rounded-full bg-glow/10 blur-3xl"
        />
        <div className="relative flex justify-center" aria-hidden="true">
          <GrowingSprout className="[&_svg]:w-[180px] sm:[&_svg]:w-[220px]" />
        </div>
        <h2 className="relative mt-4 text-3xl">Your greenhouse is empty</h2>
        <p className="relative mx-auto mt-3 max-w-md text-text-muted">
          {lastZone
            ? `Browse what thrives in Zone ${lastZone.zone} and tap Save on anything you'd like to grow. It'll be waiting here, ready to lay out in a bed.`
            : "Enter your ZIP to see what thrives where you live, then tap Save on anything you'd like to grow."}
        </p>
        <div className="relative mt-7 flex flex-wrap justify-center gap-3">
          <Link href={browseHref} className="gg-btn">
            {lastZone ? `Browse Zone ${lastZone.zone} plants` : "Find what I can grow"}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Next step: carry the collection into a bed. */}
      <div className="gg-card relative flex flex-col gap-4 overflow-hidden p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-glow/10 blur-3xl"
        />
        <div className="relative flex min-w-0 items-center gap-4">
          <div className="hidden shrink-0 -space-x-3 sm:flex" aria-hidden="true">
            {plants.slice(0, 4).map((p) => (
              <span
                key={p.id}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-night shadow-card"
              >
                <VeggieIcon emoji={p.emoji} name={p.name} size={28} />
              </span>
            ))}
          </div>
          <div className="min-w-0">
            <p className="font-display text-xl text-mist" aria-live="polite">
              {plants.length} plant{plants.length === 1 ? "" : "s"} ready to plant
            </p>
            <p className="text-sm text-text-muted">
              Next, see who makes good neighbors and lay out your bed.
            </p>
          </div>
        </div>
        <div className="relative flex flex-wrap gap-2">
          <Link href="/garden?tab=bed" className="gg-btn">
            Design a bed with these
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>

      <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {plants.map((plant, i) => (
          <li
            key={plant.id}
            className={styles.rise}
            style={{ "--i": i } as React.CSSProperties}
          >
            <PlantCard
              plant={plant}
              zone={lastZone?.zone}
              action={
                <SaveButton
                  plantId={plant.id}
                  plantName={plant.name}
                  variant="compact"
                />
              }
            />
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5 text-sm">
        <Link
          href={lastZone ? `/results/${lastZone.zip}` : "/"}
          className="font-medium text-leaf no-underline hover:text-glow-soft"
        >
          ＋ Add more plants
        </Link>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Remove all plants from your garden?")) {
              clearGarden();
            }
          }}
          className="rounded-lg border border-border bg-surface-sunken px-3 py-1.5 font-medium text-text-muted transition-colors hover:border-coleus/70 hover:text-coleus-soft"
        >
          Clear garden
        </button>
      </div>
    </div>
  );
}
