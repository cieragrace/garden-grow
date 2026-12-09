"use client";

import { useGarden } from "@/lib/useGarden";

interface SaveButtonProps {
  plantId: string;
  plantName: string;
  /** "full" for the detail page, "compact" for the corner of plant cards. */
  variant?: "full" | "compact";
  className?: string;
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
      <path
        d="M8 3v10M3 8h10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
      <path
        d="M3 8.5l3.2 3L13 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Save / unsave toggle for My Garden. Unsaved reads as an invitation
 * ("Save"); saved glows lime so the collection is visible at a glance while
 * browsing.
 */
export default function SaveButton({
  plantId,
  plantName,
  variant = "full",
  className = "",
}: SaveButtonProps) {
  const { isSaved, toggle } = useGarden();
  const saved = isSaved(plantId);

  const label = saved
    ? `Remove ${plantName} from My Garden`
    : `Save ${plantName} to My Garden`;

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={() => toggle(plantId)}
        aria-pressed={saved}
        aria-label={label}
        title={saved ? "Saved — tap to remove" : "Save to My Garden"}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold backdrop-blur-sm transition-[background-color,box-shadow,color,border-color] duration-200 ${
          saved
            ? "border border-transparent bg-primary text-night shadow-glow-sm hover:bg-glow-soft"
            : "border border-leaf/45 bg-night/70 text-glow-soft hover:border-glow/70 hover:bg-canopy hover:shadow-glow-sm"
        } ${className}`}
      >
        {saved ? <CheckIcon /> : <PlusIcon />}
        {saved ? "Saved" : "Save"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toggle(plantId)}
      aria-pressed={saved}
      aria-label={label}
      className={`${saved ? "gg-btn-ghost gg-glow-edge text-glow-soft" : "gg-btn"} ${className}`}
    >
      {saved ? <CheckIcon /> : <PlusIcon />}
      {saved ? "In My Garden" : "Save to My Garden"}
    </button>
  );
}
