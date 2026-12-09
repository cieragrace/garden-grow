"use client";

/**
 * ResultsGrid — the filterable plant grid on the results page. A client
 * component for the chip interactivity, but it still server-renders its
 * initial HTML (plants arrive as props), so the full grid stays visible to
 * crawlers.
 */

import { useMemo, useState } from "react";
import type { Plant, PlantCategory } from "@/data/plants";
import PlantCard, { MetaIcon } from "@/components/PlantCard";
import SaveButton from "@/components/SaveButton";
import styles from "@/components/specimen.module.css";

type Filter = "all" | PlantCategory | "water-wise";

/** Fixed display order for category chips. */
const CATEGORY_ORDER: PlantCategory[] = [
  "Vegetable",
  "Herb",
  "Leafy Green",
  "Root",
  "Legume",
];

export default function ResultsGrid({
  plants,
  zone,
}: {
  plants: Plant[];
  zone: number;
}) {
  const [filter, setFilter] = useState<Filter>("all");

  const categories = useMemo(() => {
    const counts = new Map<PlantCategory, number>();
    for (const p of plants) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    return CATEGORY_ORDER.filter((c) => counts.has(c)).map((c) => ({
      id: c,
      count: counts.get(c) ?? 0,
    }));
  }, [plants]);
  const waterWiseCount = plants.filter((p) => p.waterWise).length;

  const visible =
    filter === "all"
      ? plants
      : filter === "water-wise"
        ? plants.filter((p) => p.waterWise)
        : plants.filter((p) => p.category === filter);

  const chips: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "All", count: plants.length },
    ...categories.map((c) => ({ id: c.id as Filter, label: c.id, count: c.count })),
    ...(waterWiseCount > 0
      ? [{ id: "water-wise" as Filter, label: "Water-wise", count: waterWiseCount }]
      : []),
  ];

  return (
    <div>
      <div
        className="mt-5 flex flex-wrap gap-2"
        role="group"
        aria-label="Filter plants"
      >
        {chips.map((chip) => {
          const active = chip.id === filter;
          const isWater = chip.id === "water-wise";
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(chip.id)}
              className={`gg-chip cursor-pointer transition-[color,border-color,background-color,box-shadow] duration-150 ${
                active
                  ? "gg-glow-edge bg-canopy text-glow-soft"
                  : isWater
                    ? "text-lavender hover:border-lavender/50 hover:bg-canopy/60"
                    : "hover:border-leaf/50 hover:bg-canopy/60 hover:text-mist"
              }`}
            >
              {isWater ? <MetaIcon kind="water" className="h-3.5 w-3.5" /> : null}
              {chip.label}
              <span
                className={`text-xs tabular-nums ${active ? "text-glow" : "text-text-dim"}`}
              >
                {chip.count}
              </span>
            </button>
          );
        })}
      </div>

      <p className="sr-only" aria-live="polite">
        {visible.length} plant{visible.length === 1 ? "" : "s"} shown.
      </p>

      {/* Keyed by filter so a new filter re-staggers the whole grid in. */}
      <ul key={filter} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {visible.map((plant, i) => (
          <li
            key={plant.id}
            className={styles.rise}
            style={{ "--i": i } as React.CSSProperties}
          >
            <PlantCard
              plant={plant}
              zone={zone}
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
    </div>
  );
}
