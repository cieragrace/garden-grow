import Link from "next/link";

export default function PlantNotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
      <div className="text-5xl" aria-hidden="true">
        🌵
      </div>
      <h1 className="mt-4 text-3xl font-display">We couldn&apos;t find that plant</h1>
      <p className="mt-3 text-text-muted">
        It may have been moved or never existed in our garden.
      </p>
      <Link
        href="/"
        className="gg-btn mt-8"
      >
        Back home
      </Link>
    </div>
  );
}
