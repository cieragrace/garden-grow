import type { Plant } from "@/data/plants";

interface HowToPlantProps {
  plant: Plant;
}

/**
 * "How to plant" — depth, seed spacing, row spacing, and mature size as four
 * numbered steps, each on its own glowing-node card.
 */
export default function HowToPlant({ plant }: HowToPlantProps) {
  const steps: { label: string; value: string }[] = [
    { label: "Sow at the right depth", value: plant.plantingDepth },
    { label: "Space the seeds", value: plant.seedSpacing },
    { label: "Space the rows", value: plant.rowSpacing },
    { label: "Leave room to grow", value: plant.matureSize },
  ];

  return (
    <section className="mt-12" aria-labelledby="how-to-plant-heading">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-leaf">
        In the ground
      </p>
      <h2 id="how-to-plant-heading" className="mt-1 text-2xl sm:text-3xl">
        How to plant
      </h2>

      <ol className="relative mt-6 grid gap-4 sm:grid-cols-2">
        {steps.map((step, i) => (
          <li key={step.label} className="gg-card relative flex gap-4 p-5">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-glow/50 bg-night font-display text-base font-semibold text-glow shadow-glow-sm"
            >
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                {step.label}
              </p>
              <p className="mt-1 text-mist">{step.value}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
