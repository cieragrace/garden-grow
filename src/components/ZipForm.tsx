"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { isValidZip } from "@/lib/zones";

interface ZipFormProps {
  /** Prefill the input (e.g. on the results page). */
  initialZip?: string;
  /** "stacked" for the hero, "inline" for the compact results-page changer. */
  layout?: "stacked" | "inline";
  ctaLabel?: string;
}

export default function ZipForm({
  initialZip = "",
  layout = "stacked",
  ctaLabel = "See what I can grow",
}: ZipFormProps) {
  const router = useRouter();
  const inputId = useId();
  const [zip, setZip] = useState(initialZip);
  const [error, setError] = useState<string | null>(null);

  const valid = isValidZip(zip);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) {
      setError("Please enter a valid 5-digit US ZIP code.");
      return;
    }
    setError(null);
    router.push(`/results/${zip}`);
  }

  const isInline = layout === "inline";

  return (
    <form
      onSubmit={handleSubmit}
      className={
        isInline
          ? "flex flex-col gap-2 sm:flex-row sm:items-end"
          : "gg-card flex w-full max-w-md flex-col gap-3 p-5 text-left sm:p-6"
      }
      noValidate
    >
      <div className={isInline ? "flex-1" : ""}>
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-mist"
        >
          Your ZIP code
        </label>
        <input
          id={inputId}
          name="zip"
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          pattern="\d{5}"
          maxLength={5}
          placeholder="e.g. 80205"
          value={zip}
          onChange={(e) => {
            setZip(e.target.value.replace(/\D/g, "").slice(0, 5));
            if (error) setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            error ? `${inputId}-error` : `${inputId}-hint`
          }
          className={`gg-input mt-1.5 ${
            isInline ? "" : "py-3 text-lg tracking-[0.2em] placeholder:tracking-normal"
          } ${error ? "border-coleus/70" : ""}`}
        />
        <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-fern">
          5 digits — we&apos;ll find your USDA hardiness zone.
        </p>
        {error ? (
          <p
            id={`${inputId}-error`}
            role="alert"
            className="mt-1 min-h-[1rem] text-xs font-medium text-coleus-soft"
          >
            {error}
          </p>
        ) : (
          // Spacer keeps layout stable without an empty live region on mount.
          <p aria-hidden="true" className="mt-1 min-h-[1rem] text-xs" />
        )}
      </div>

      <button
        type="submit"
        aria-disabled={!valid}
        className={`gg-btn ${isInline ? "" : "py-3 text-base"}`}
      >
        {ctaLabel}
      </button>
    </form>
  );
}
