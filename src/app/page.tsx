import type { Metadata } from "next";
import GrowingSprout from "@/components/GrowingSprout";
import HeroEntry from "@/components/HeroEntry";

export const metadata: Metadata = {
  title: "Garden Grow — Find what to plant in your zone",
  description:
    "Enter your ZIP code to find your USDA hardiness zone and a personalized list of vegetables and herbs you can grow.",
};

const STEPS = [
  {
    title: "Enter your ZIP",
    body: "We look up your USDA hardiness zone: the one number that says how long and warm your growing season runs.",
    tone: "text-glow border-glow/50 shadow-[0_0_16px_-4px_rgb(163_232_106/0.7)]",
    seam: "via-glow/60",
  },
  {
    title: "See what grows",
    body: "Browse vegetables and herbs that thrive in your zone, with sun and water needs at a glance.",
    tone: "text-marigold border-marigold/50 shadow-[0_0_16px_-4px_rgb(242_163_58/0.6)]",
    seam: "via-marigold/60",
  },
  {
    title: "Plan and save",
    body: "Open any plant for a zone-specific planting calendar, then save favorites and lay out a bed in My Garden.",
    tone: "text-lavender border-lavender/50 shadow-[0_0_16px_-4px_rgb(168_139_224/0.6)]",
    seam: "via-lavender/60",
  },
];

export default function Home() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6">
      {/* Hero */}
      <section className="relative flex flex-col items-center gap-6 pt-6 pb-16 text-center sm:pt-8 sm:pb-24">
        <GrowingSprout className="-mb-2" />
        <h1 className="font-display text-[2.6rem] leading-[1.05] text-mist sm:text-6xl md:text-7xl">
          What can you grow
          <br className="hidden sm:block" />{" "}
          <span className="bg-gradient-to-r from-glow-soft via-glow to-leaf bg-clip-text text-transparent drop-shadow-[0_0_22px_rgb(163_232_106/0.35)]">
            where you live?
          </span>
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-fern sm:text-lg">
          Garden Grow turns your ZIP code into a planting list made for your
          ground. Find your hardiness zone, discover crops that thrive nearby,
          and sketch a plan for the season. No green thumb required.
        </p>

        <HeroEntry />
      </section>

      {/* How it works */}
      <section className="pb-20" aria-labelledby="how-heading">
        <h2 id="how-heading" className="sr-only">
          How Garden Grow works
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="gg-card relative overflow-hidden p-6">
              <div
                aria-hidden="true"
                className={`absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent ${step.seam} to-transparent`}
              />
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-full border bg-night/60 font-display text-base font-semibold ${step.tone}`}
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <span className="text-xs font-semibold tracking-[0.18em] text-dim uppercase">
                  Step {i + 1}
                </span>
              </div>
              <h3 className="mt-4 text-xl text-glow-soft">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-fern">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
