"use client";

/**
 * AddToBedButton — one-tap "Add to my bed" from a plant page: saves the plant
 * to My Garden, makes sure it's in the persisted bed plan (BedDesigner seeds
 * from saved plants when no plan exists yet), then opens the Bed Layout tab.
 */

import { useRouter } from "next/navigation";
import { addToGarden } from "@/lib/garden";
import { readBedPlan, writeBedPlan } from "@/lib/bedPlan";

export default function AddToBedButton({ plantId }: { plantId: string }) {
  const router = useRouter();

  return (
    <button
      type="button"
      className="gg-btn-ghost"
      onClick={() => {
        addToGarden(plantId);
        const plan = readBedPlan();
        if (plan && !(plan.qty[plantId] > 0)) {
          writeBedPlan({ ...plan, qty: { ...plan.qty, [plantId]: 1 } });
        }
        router.push("/garden?tab=bed");
      }}
    >
      <svg viewBox="0 0 16 16" className="h-4 w-4 text-cedar" aria-hidden="true">
        <rect x="1.5" y="4" width="13" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M5.5 4v8M10.5 4v8" stroke="currentColor" strokeWidth="1.2" opacity=".7" />
      </svg>
      Add to my bed
      <span aria-hidden="true">→</span>
    </button>
  );
}
