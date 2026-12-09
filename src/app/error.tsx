"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the error for diagnostics; replace with real logging if desired.
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
      <div className="text-5xl drop-shadow-[0_0_18px_rgb(163_232_106/0.45)]" aria-hidden="true">
        🥀
      </div>
      <h1 className="mt-4 font-display text-4xl text-mist md:text-5xl">
        Something wilted
      </h1>
      <p className="mt-3 text-fern">
        We hit an unexpected snag while loading this page. Give it another go;
        a fresh try often does the trick.
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={reset}
          className="gg-btn"
        >
          Try again
        </button>
        <Link
          href="/"
          className="gg-btn-ghost"
        >
          Back to the garden
        </Link>
      </div>
    </div>
  );
}
