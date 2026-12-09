import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
      <div className="text-5xl drop-shadow-[0_0_18px_rgb(163_232_106/0.45)]" aria-hidden="true">
        🌱
      </div>
      <h1 className="mt-4 font-display text-4xl text-mist md:text-5xl">
        This patch is empty
      </h1>
      <p className="mt-3 text-fern">
        We couldn&apos;t find the page you were looking for. It may have been
        moved, or the link might be a little weathered.
      </p>
      <div className="mt-8 flex justify-center">
        <Link
          href="/"
          className="gg-btn"
        >
          Back to the garden
        </Link>
      </div>
    </div>
  );
}
