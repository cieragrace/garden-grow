"use client";

/**
 * GardenHub — the unified planning hub at /garden. Three accessible tabs:
 *   - "My Plants"  — the saved-plants collection (MyPlantsPanel)
 *   - "Companions" — the companion-planting experience (CompanionsPanel)
 *   - "Bed Layout" — the to-scale Bed Designer (BedDesigner)
 *
 * Tab state lives in the URL (?tab=…) so tabs are linkable and the old
 * /planner route can redirect to /garden?tab=companions. We keep a local mirror
 * so switching tabs is instant and doesn't depend on a navigation round-trip.
 *
 * Tabs follow the WAI-ARIA Tabs pattern: role=tablist/tab/tabpanel, roving
 * tabindex, aria-selected, and Left/Right/Home/End keyboard support.
 */

import {
  Suspense,
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useGarden } from "@/lib/useGarden";
import { useLastZone } from "@/lib/useLastZone";
import MyPlantsPanel from "@/components/MyPlantsPanel";
import CompanionsPanel from "@/components/CompanionsPanel";
import BedDesigner from "@/components/BedDesigner";

/** Track first client mount so SSR + first paint match, avoiding hydration flicker. */
function useMounted(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

type TabId = "plants" | "companions" | "bed";

/** Ordered as the planning path: collect → check neighbors → lay out. */
const TABS: { id: TabId; label: string; hint: string }[] = [
  { id: "plants", label: "My Plants", hint: "Collect" },
  { id: "companions", label: "Companions", hint: "Check neighbors" },
  { id: "bed", label: "Bed Layout", hint: "Lay it out" },
];

function normalizeTab(value: string | null): TabId {
  return value === "companions" || value === "bed" ? value : "plants";
}

export default function GardenHub() {
  return (
    // useSearchParams must be wrapped in Suspense in the App Router.
    <Suspense fallback={<HubShell />}>
      <HubInner />
    </Suspense>
  );
}

function HubInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useMounted();
  const { count } = useGarden();
  const lastZone = useLastZone();

  const urlTab = normalizeTab(searchParams.get("tab"));
  const [active, setActive] = useState<TabId>(urlTab);

  // Re-sync local state ONLY when the URL tab changes externally (redirect,
  // back/forward) — not as an echo of our own selectTab. selectTab sets `active`
  // immediately and then router.replace updates the URL a render later; without
  // this guard that intermediate render would see urlTab (old) !== active (new)
  // and revert the tab, flickering on every click. Comparing against the
  // previous urlTab tells us whether the URL itself actually moved.
  //
  // The "previous value" lives in state (not a ref) so this stays within React's
  // adjusting-state-on-prop-change pattern — refs must not be read/written during
  // render. The setState calls short-circuit (guard becomes false) so there's no
  // loop, and React re-renders this component before its children.
  const [prevUrlTab, setPrevUrlTab] = useState(urlTab);
  if (urlTab !== prevUrlTab) {
    setPrevUrlTab(urlTab);
    if (urlTab !== active && mounted) {
      setActive(urlTab);
    }
  }

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectTab = useCallback(
    (id: TabId) => {
      setActive(id);
      // Shallow URL update so the tab is linkable without a full navigation.
      const params = new URLSearchParams(searchParams.toString());
      if (id === "plants") params.delete("tab");
      else params.set("tab", id);
      const qs = params.toString();
      router.replace(qs ? `/garden?${qs}` : "/garden", { scroll: false });
    },
    [router, searchParams],
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const idx = TABS.findIndex((t) => t.id === active);
      let next = idx;
      if (e.key === "ArrowRight") next = (idx + 1) % TABS.length;
      else if (e.key === "ArrowLeft")
        next = (idx - 1 + TABS.length) % TABS.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = TABS.length - 1;
      else return;
      e.preventDefault();
      const nextTab = TABS[next];
      selectTab(nextTab.id);
      tabRefs.current[next]?.focus();
    },
    [active, selectTab],
  );

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {mounted && lastZone !== null ? (
            <Link
              href={`/results/${lastZone.zip}`}
              className="gg-chip no-underline transition-colors hover:border-glow/50 hover:text-glow-soft"
            >
              <span aria-hidden="true">←</span>
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-glow shadow-glow-sm"
              />
              Zone {lastZone.zone} plants
              <span className="text-text-dim">· {lastZone.zip}</span>
            </Link>
          ) : null}
          <h1 className="mt-3 text-4xl md:text-5xl">
            My <span className="text-glow-soft">Garden</span>
          </h1>
          <p className="mt-2 max-w-lg text-text-muted">
            Collect crops, check who makes good neighbors, then lay out your
            bed to scale.
          </p>
        </div>
        {mounted ? (
          <span
            className="gg-chip border-glow/40 px-4 py-1.5 text-sm text-glow-soft max-sm:hidden"
            aria-label={`${count} plant${count === 1 ? "" : "s"} saved`}
          >
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-glow shadow-glow-sm"
            />
            <span className="font-display text-base font-semibold tabular-nums">
              {count}
            </span>
            saved
          </span>
        ) : null}
      </header>

      {/* Tabs: a dark glass segmented track; the active tab is lit from below. */}
      <div
        role="tablist"
        aria-label="Garden planning views"
        onKeyDown={onKeyDown}
        className="gg-glass mt-8 grid grid-cols-3 gap-1 rounded-2xl border border-border p-1.5 shadow-card"
      >
        {TABS.map((tab, i) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              id={`tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => selectTab(tab.id)}
              className={`group relative flex flex-col items-center gap-0.5 overflow-hidden rounded-xl px-2 py-2.5 text-center transition-[background-color,color,box-shadow] duration-200 sm:flex-row sm:justify-center sm:gap-2.5 sm:px-4 ${
                selected
                  ? "bg-canopy text-glow-soft shadow-[inset_0_1px_0_color-mix(in_oklab,var(--color-glow-soft)_12%,transparent)]"
                  : "text-text-muted hover:bg-canopy/50 hover:text-mist"
              }`}
            >
              <span
                aria-hidden="true"
                className={`hidden h-6 w-6 shrink-0 items-center justify-center rounded-full border font-display text-xs font-semibold sm:flex ${
                  selected
                    ? "border-glow/60 bg-night text-glow shadow-glow-sm"
                    : "border-border text-text-dim group-hover:border-leaf/50"
                }`}
              >
                {i + 1}
              </span>
              <span className="text-sm font-semibold">
                {tab.label}
                {tab.id === "plants" && mounted && count > 0 ? (
                  <span className={`ml-1.5 text-xs tabular-nums ${selected ? "text-glow" : "text-text-dim"}`}>
                    {count}
                  </span>
                ) : null}
              </span>
              <span aria-hidden="true" className={`text-[0.7rem] sm:hidden ${selected ? "text-fern" : "text-text-dim"}`}>
                {tab.hint}
              </span>
              {/* Glow indicator */}
              <span
                aria-hidden="true"
                className={`absolute inset-x-5 bottom-0 h-0.5 rounded-full bg-glow transition-opacity duration-200 ${
                  selected ? "opacity-100 shadow-[0_0_12px_2px_color-mix(in_oklab,var(--color-glow)_70%,transparent)]" : "opacity-0"
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Panels */}
      <div className="mt-8">
        {!mounted ? (
          <p className="text-text-muted" aria-busy="true">
            Loading your garden…
          </p>
        ) : (
          TABS.map((tab) => (
            <div
              key={tab.id}
              role="tabpanel"
              id={`panel-${tab.id}`}
              aria-labelledby={`tab-${tab.id}`}
              hidden={tab.id !== active}
              tabIndex={0}
              className="rounded-xl focus:outline-none"
            >
              {tab.id === active ? <TabContent tab={tab.id} /> : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function TabContent({ tab }: { tab: TabId }) {
  if (tab === "companions") return <CompanionsPanel />;
  if (tab === "bed") return <BedDesigner />;
  return <MyPlantsPanel />;
}

/** Neutral shell shown during Suspense fallback (SSR-safe). */
function HubShell() {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10" aria-busy="true">
      <h1 className="mt-3 text-4xl md:text-5xl">
        My <span className="text-glow-soft">Garden</span>
      </h1>
      <p className="mt-2 text-text-muted">Loading your garden…</p>
    </div>
  );
}
