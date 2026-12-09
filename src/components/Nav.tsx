"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { useGarden } from "@/lib/useGarden";
import { useLastZone } from "@/lib/useLastZone";

/** True only after the first client mount, so SSR + first paint match. */
function useMounted(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/** Brand mark: a small glowing seedling over a lime soil line. */
function BrandMark() {
  return (
    <svg
      viewBox="0 0 32 32"
      width={30}
      height={30}
      aria-hidden="true"
      focusable="false"
      className="drop-shadow-[0_0_6px_rgb(163_232_106/0.55)] transition-[filter] group-hover:drop-shadow-[0_0_10px_rgb(163_232_106/0.8)]"
    >
      <path
        d="M4 27.5h24"
        stroke="var(--color-glow)"
        strokeOpacity={0.55}
        strokeWidth={1}
        strokeLinecap="round"
      />
      <circle cx={16} cy={27.5} r={1.6} fill="var(--color-glow-soft)" />
      <path
        d="M16 27 C 15.6 22, 16.4 18, 16 13"
        stroke="var(--color-leaf)"
        strokeWidth={1.8}
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M15.8 20 C 11 19.6, 8 16.4, 7.6 12.6 C 12.2 12.6, 15.4 15.4, 15.8 20 Z"
        fill="var(--color-leaf)"
      />
      <path
        d="M16.2 15.5 C 21 15, 24 11.5, 24.4 7.2 C 19.6 7.4, 16.4 10.6, 16.2 15.5 Z"
        fill="var(--color-glow)"
      />
    </svg>
  );
}

const LINK_BASE =
  "relative flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 font-medium no-underline transition-colors sm:px-3";
const LINK_IDLE = "text-fern hover:bg-canopy/70 hover:text-mist";
const LINK_ACTIVE =
  "text-glow-soft bg-canopy/60 after:absolute after:inset-x-2 after:-bottom-[13px] sm:after:inset-x-3 after:h-px after:bg-glow after:shadow-[0_0_8px_1px_rgb(163_232_106/0.8)]";

export default function Nav() {
  const { count } = useGarden();
  const lastZone = useLastZone();
  const mounted = useMounted();
  const pathname = usePathname() ?? "/";
  const showZone = mounted && lastZone !== null;

  const isHome = pathname === "/";
  const isResults = pathname.startsWith("/results") || pathname.startsWith("/plant");
  const isGarden = pathname.startsWith("/garden");

  const cls = (active: boolean) =>
    `${LINK_BASE} ${active ? LINK_ACTIVE : LINK_IDLE}`;

  return (
    <header className="gg-nav gg-glass sticky top-0 z-20 border-b border-border/80 shadow-[0_1px_0_rgb(163_232_106/0.05),0_10px_30px_-20px_rgb(0_0_0/0.9)]">
      <nav
        className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6"
        aria-label="Primary"
      >
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-1.5 whitespace-nowrap font-display text-lg font-semibold sm:gap-2 sm:text-xl tracking-tight text-mist no-underline transition-colors hover:text-glow-soft"
        >
          <BrandMark />
          <span>
            Garden <span className="text-glow-soft">Grow</span>
          </span>
        </Link>

        <ul className="flex items-center gap-0.5 text-sm sm:gap-2">
          <li className="hidden sm:block">
            {/* On phones the brand mark is the Home link. */}
            <Link
              href="/"
              className={cls(isHome)}
              aria-current={isHome ? "page" : undefined}
            >
              Home
            </Link>
          </li>
          {showZone ? (
            <li>
              <Link
                href={`/results/${lastZone.zip}`}
                className={cls(isResults)}
                aria-current={
                  pathname === `/results/${lastZone.zip}` ? "page" : undefined
                }
                aria-label={`Plants you can grow in USDA Zone ${lastZone.zone}`}
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-glow shadow-[0_0_6px_1px_rgb(163_232_106/0.8)]"
                />
                Zone {lastZone.zone}
              </Link>
            </li>
          ) : null}
          <li>
            <Link
              href="/garden"
              className={cls(isGarden)}
              aria-current={isGarden ? "page" : undefined}
            >
              My Garden
              <span
                className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                  count > 0
                    ? "bg-glow text-night shadow-[0_0_10px_-1px_rgb(163_232_106/0.7)]"
                    : "border border-border text-fern"
                }`}
                aria-label={`${count} plant${count === 1 ? "" : "s"} saved`}
              >
                {count}
              </span>
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}
