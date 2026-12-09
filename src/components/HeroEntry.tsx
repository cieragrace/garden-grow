"use client";

/**
 * HeroEntry — the zone-aware entry control under the home hero header.
 *
 * - First-time visitors (or anyone with no saved zone) see the ZIP box.
 * - Returning visitors see their zone + actions: "See your plants", "Change ZIP",
 *   and "Clear". "Change ZIP" and "Clear" both bring the ZIP box back ("Clear"
 *   also forgets the saved zone).
 *
 * Rendered after mount to avoid a hydration mismatch (the server can't know the
 * remembered zone); before mount it shows the ZIP box, matching SSR.
 */

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useLastZone } from "@/lib/useLastZone";
import { clearLastZone } from "@/lib/lastZone";
import ZipForm from "@/components/ZipForm";

/** True only after first client mount, so SSR + first paint match. */
function useMounted(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export default function HeroEntry() {
  const lastZone = useLastZone();
  const mounted = useMounted();
  const [editing, setEditing] = useState(false);

  const showActions = mounted && lastZone !== null && !editing;

  if (showActions) {
    return (
      <div className="gg-card mt-2 w-full max-w-md p-5 text-center sm:p-6">
        <p className="text-sm text-fern">
          You&apos;re set for{" "}
          <span className="gg-glow font-semibold">
            USDA Zone {lastZone.zone}
          </span>
          .
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            href={`/results/${lastZone.zip}`}
            className="gg-btn"
          >
            See your plants →
          </Link>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="gg-btn-ghost"
          >
            Change ZIP
          </button>
          <button
            type="button"
            onClick={() => {
              clearLastZone();
              setEditing(false);
            }}
            className="inline-flex items-center justify-center rounded-lg px-5 py-2.5 font-medium text-fern transition-colors hover:text-coleus-soft"
          >
            Clear
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-2 flex w-full flex-col items-center gap-2">
      <ZipForm initialZip={editing && lastZone ? lastZone.zip : ""} />
      {editing && lastZone ? (
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="text-xs font-medium text-fern underline-offset-2 hover:text-glow-soft hover:underline"
        >
          Cancel
        </button>
      ) : (
        <p className="mt-1 text-sm text-fern">
          Just looking around?{" "}
          <Link
            href="/results/80205"
            className="font-medium text-leaf underline-offset-4 transition-colors hover:text-glow hover:underline"
          >
            Try Denver — 80205
          </Link>
        </p>
      )}
    </div>
  );
}
