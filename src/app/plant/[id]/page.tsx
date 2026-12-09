import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPlantById, plants } from "@/data/plants";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import HowToPlant from "@/components/HowToPlant";
import SaveButton from "@/components/SaveButton";
import VeggieIcon from "@/components/VeggieIcon";
import { MetaIcon } from "@/components/PlantCard";
import specimen from "@/components/specimen.module.css";
import AddToBedButton from "./AddToBedButton";
import Crumbs from "./Crumbs";
import ZoneAware from "./ZoneAware";

interface PageProps {
  params: Promise<{ id: string }>;
}

/**
 * The dataset is fully static, so every plant page prerenders at build time.
 * Zone personalization (?zone=N) lives in the ZoneAware client child, which
 * reads searchParams without forcing the page dynamic.
 */
export function generateStaticParams() {
  return plants.map((p) => ({ id: p.id }));
}

/** Unknown ids 404 immediately instead of attempting a dynamic render. */
export const dynamicParams = false;

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const plant = getPlantById(id);
  if (!plant) {
    return { title: "Plant not found" };
  }
  return {
    title: `${plant.name} — care & planting calendar`,
    description: plant.description,
  };
}

export default async function PlantPage({ params }: PageProps) {
  const { id } = await params;

  const plant = getPlantById(id);
  if (!plant) notFound();

  // Structured data so search/AI results can cite the page as a growing guide.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `How to grow ${plant.name}`,
    description: plant.description,
    image: `${SITE_URL}/opengraph-image`,
    author: { "@type": "Person", name: "Ciera Muniz" },
    publisher: { "@type": "Organization", name: SITE_NAME },
    mainEntityOfPage: `${SITE_URL}/plant/${plant.id}`,
  };

  const zoneRange =
    plant.zones.length === 0
      ? "—"
      : `${Math.min(...plant.zones)}–${Math.max(...plant.zones)}`;

  const facts: { kind: "sun" | "water" | "spacing" | "time"; label: string; value: string }[] = [
    { kind: "sun", label: "Sun", value: plant.sun },
    { kind: "water", label: "Water", value: plant.water },
    { kind: "spacing", label: "Row spacing", value: plant.rowSpacing },
    { kind: "spacing", label: "Seed spacing", value: plant.seedSpacing },
    { kind: "time", label: "Harvest in", value: plant.growingDuration || "Perennial" },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Crumbs plantName={plant.name} />

      {/* Hero: the specimen under a grow light. */}
      <header className="gg-card relative overflow-hidden">
        <div className="relative grid gap-6 p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8 sm:p-8">
          <div
            className={`relative mx-auto flex h-44 w-44 items-center justify-center overflow-hidden rounded-full border border-glow/30 shadow-glow sm:h-52 sm:w-52 ${specimen.halo}`}
            aria-hidden="true"
          >
            <span className={`relative ${specimen.icon}`}>
              <VeggieIcon emoji={plant.emoji} name={plant.name} size={128} />
            </span>
          </div>

          <div className="min-w-0 text-center sm:text-left">
            <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
              <span className="gg-chip text-glow-soft">{plant.category}</span>
              <span className="gg-chip">Zones {zoneRange}</span>
              {plant.waterWise ? (
                <span className="gg-chip border-lavender/40 text-lavender">
                  <MetaIcon kind="water" className="h-3 w-3" />
                  Water-wise
                </span>
              ) : null}
            </div>
            <h1 className="mt-3 text-5xl leading-none sm:text-6xl">
              {plant.name}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-text-muted sm:text-lg">
              {plant.description}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">
              <SaveButton plantId={plant.id} plantName={plant.name} />
              <AddToBedButton plantId={plant.id} />
            </div>
          </div>
        </div>

        {/* Care at a glance: a stat strip along the bottom of the hero. */}
        <section aria-labelledby="care-heading" className="border-t border-border/70 bg-surface-sunken/60">
          <h2 id="care-heading" className="sr-only">
            Care at a glance
          </h2>
          <dl className="grid grid-cols-2 sm:grid-cols-5">
            {facts.map((fact, i) => (
              <div
                key={fact.label}
                className={`flex flex-col gap-1 p-4 sm:px-5 ${i > 0 ? "sm:border-l sm:border-border/60" : ""} ${i === facts.length - 1 ? "col-span-2 sm:col-span-1" : ""}`}
              >
                <dt className="flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-wider text-text-dim">
                  <span className="text-leaf">
                    <MetaIcon kind={fact.kind} />
                  </span>
                  {fact.label}
                </dt>
                <dd className="text-sm text-mist">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </header>

      {/* Calendar + companions personalize to ?zone=N client-side; the
          how-to-plant section stays server-rendered between them. */}
      <Suspense
        fallback={
          <div className="gg-card mt-10 h-64 animate-pulse" />
        }
      >
        <ZoneAware plant={plant}>
          <HowToPlant plant={plant} />
        </ZoneAware>
      </Suspense>
    </div>
  );
}
