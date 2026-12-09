export default function Footer() {
  return (
    <footer className="gg-glass relative mt-auto border-t border-border/80">
      {/* Faint lime seam along the top edge, like a grid line in the soil. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 -top-px mx-auto h-px max-w-3xl bg-gradient-to-r from-transparent via-glow/40 to-transparent"
      />
      <div className="mx-auto max-w-5xl px-4 py-8 text-center text-sm text-fern sm:px-6">
        <p>
          Recreated by{" "}
          <a
            href="https://cieragraceconsulting.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-leaf underline-offset-2 hover:text-glow-soft hover:underline"
          >
            Ciera Grace Consulting
          </a>
        </p>
        <p className="mt-1 text-xs text-dim">
          Zone data is approximate — always check your local last-frost date.
        </p>
      </div>
    </footer>
  );
}
