"use client";

/**
 * Crumbs — plant-page breadcrumb. When a zone is remembered, adds a
 * "Zone {n} plants" crumb back to the results list so the browse → detail →
 * browse loop doesn't lean on the Back button. Renders the plain
 * Home / {plant} crumb on the server and first paint (the server can't know
 * the visitor's zone), then upgrades after mount.
 */

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useLastZone } from "@/lib/useLastZone";

/** True only after first client mount, so SSR + first paint match. */
function useMounted(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export default function Crumbs({ plantName }: { plantName: string }) {
  const lastZone = useLastZone();
  const mounted = useMounted();

  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-y-1 text-sm">
      <Link href="/" className="text-text-muted no-underline hover:text-glow-soft">
        Home
      </Link>
      {mounted && lastZone !== null ? (
        <>
          <span className="mx-2 text-text-dim" aria-hidden="true">
            /
          </span>
          <Link
            href={`/results/${lastZone.zip}`}
            className="inline-flex items-center gap-1.5 text-text-muted no-underline hover:text-glow-soft"
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-glow shadow-glow-sm"
            />
            Zone {lastZone.zone} plants
          </Link>
        </>
      ) : null}
      <span className="mx-2 text-text-dim" aria-hidden="true">
        /
      </span>
      <span className="text-mist" aria-current="page">
        {plantName}
      </span>
    </nav>
  );
}
