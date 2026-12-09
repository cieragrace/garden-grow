"use client";

/**
 * SavedDock — floating next-step bar on the results page. Appears once at
 * least one plant is saved: "N saved — Plan your bed →". Client sliver so the
 * results grid stays server-rendered; renders nothing on the server.
 */

import Link from "next/link";
import { useGarden } from "@/lib/useGarden";
import styles from "@/components/specimen.module.css";

export default function SavedDock() {
  const { count } = useGarden();
  if (count === 0) return null;

  return (
    <div className="gg-saved-dock pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-3 sm:bottom-6 print:hidden">
      <div
        className={`gg-glass gg-glow-edge pointer-events-auto bg-night/90 flex items-center gap-1 rounded-full border p-1.5 pl-4 ${styles.dock}`}
        role="status"
        aria-live="polite"
      >
        <Link
          href="/garden"
          className="flex items-center gap-2 pr-2 text-sm font-medium text-mist no-underline hover:text-glow-soft"
        >
          <span
            aria-hidden="true"
            className="flex h-6 min-w-6 items-center justify-center rounded-full bg-canopy px-1.5 text-xs font-semibold tabular-nums text-glow shadow-glow-sm"
          >
            {count}
          </span>
          saved
          <span className="hidden text-text-muted sm:inline">in My Garden</span>
        </Link>
        <Link
          href="/garden?tab=bed"
          className="gg-btn rounded-full px-4 py-2 text-sm"
        >
          Plan your bed
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
