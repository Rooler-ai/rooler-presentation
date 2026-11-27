"use client";

import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";

import { cn } from "@/shared/lib/cn";

export interface PillTabItem<T extends string> {
  value: T;
  label: string;
  /** Optional 16px leading icon; keeps its own color in both states. */
  icon?: ReactNode;
  /**
   * Optional trailing count chip (Figma TapBar "Services used 4"): 20px round,
   * 10/14 semibold; grey on the active white tab, white on the grey track.
   * Grows into a pill past two digits.
   */
  count?: number;
  /**
   * Replaces the count chip's colours in both states — a status colour with
   * white text (the fleet map's status bar: `bg-accent-green text-white`).
   */
  countClassName?: string;
}

export interface PillTabsProps<T extends string> {
  items: readonly PillTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /**
   * Extra classes for each tab button — pass a fixed width (`w-[120px]`) to get
   * the equal-width Figma TapBar; without it tabs hug their labels.
   */
  itemClassName?: string;
  /**
   * Keeps the slide across a remount: a switcher rendered inside per-tab
   * content (it mounts afresh on every tab change) starts its active card
   * where the last switcher with the same id left it, then slides.
   */
  layoutId?: string;
  className?: string;
  /** Accessible name for the tablist (e.g. "Users section"). */
  ariaLabel?: string;
}

/** The active tab's white card. */
const CARD = "rounded-[10px] bg-surface shadow-[0px_1px_8px_0px_rgba(137,134,134,0.25)]";

/** The active card's box inside the track (offsets from the track's padding edge). */
type PillBox = { x: number; y: number; width: number; height: number };

/** The last box per `layoutId`, so a remounted switcher slides from where the old one was. */
const lastBoxes = new Map<string, PillBox>();

/**
 * Pill-styled segmented switcher (Figma TapBar 211:8927) — bordered
 * `bg-surface-secondary` track, divider lines between items, active item on a
 * white card with a soft shadow. Used for detail-page Files/Activity/Notes,
 * the create-load Auto/Manual switch and the waypoint Pickup/Dropoff toggle.
 */
export function PillTabs<T extends string>({
  items,
  value,
  onChange,
  itemClassName,
  layoutId,
  className,
  ariaLabel,
}: PillTabsProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);
  const itemsKey = items.map((item) => item.value).join("\u0000");
  const [box, setBox] = useState<PillBox | null>(null);
  // Where a remounted switcher's card starts (see `layoutId`), read once.
  const [from] = useState(() => (layoutId ? lastBoxes.get(layoutId) : undefined));

  // The card follows the active tab by its offsets in the track — not by a
  // shared-layout animation, which measured from viewport boxes and, inside
  // a dialog still zooming in, slid in from a stale spot (E-sign's send
  // dialog dropped ~30px and came back up).
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!active || active.offsetWidth === 0) {
        setBox(null);
        return;
      }
      const next = {
        x: active.offsetLeft,
        y: active.offsetTop,
        width: active.offsetWidth,
        height: active.offsetHeight,
      };
      if (layoutId) lastBoxes.set(layoutId, next);
      setBox((prev) =>
        prev &&
        prev.x === next.x &&
        prev.y === next.y &&
        prev.width === next.width &&
        prev.height === next.height
          ? prev
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
    // By the tabs' values, not the array: callers map `items` inline.
  }, [value, itemsKey, layoutId]);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex items-center gap-2 rounded-[14px] border border-line bg-surface-secondary p-1",
        className,
      )}
    >
      {box ? (
        <motion.span
          aria-hidden
          initial={from ?? false}
          animate={box}
          transition={{ duration: 0.14, ease: "easeOut" }}
          className={cn("pointer-events-none absolute top-0 left-0", CARD)}
        />
      ) : null}
      {items.map((item, index) => (
        <Fragment key={item.value}>
          {index > 0 ? <span className="h-4 w-px shrink-0 bg-line" /> : null}
          <button
            type="button"
            role="tab"
            aria-selected={item.value === value}
            onClick={() => onChange(item.value)}
            className={cn(
              "relative h-8 rounded-[10px] px-3 text-sm text-label outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              itemClassName,
            )}
          >
            {/* Until the card is measured (server HTML, the first paint) the
                active tab draws its own, so it never looks unselected. */}
            {box === null && item.value === value ? (
              <span aria-hidden className={cn("absolute inset-0", CARD)} />
            ) : null}
            <span
              className={cn(
                "relative z-10 flex items-center justify-center gap-1.5",
                item.value === value ? "font-semibold" : "font-medium",
              )}
            >
              {item.icon}
              {/* Bold reserve keeps unfixed-width tabs from shifting as the
                  active weight changes. */}
              <span className="flex flex-col items-center">
                {item.label}
                <span aria-hidden className="invisible h-0 overflow-hidden font-semibold">
                  {item.label}
                </span>
              </span>
              {item.count != null ? (
                <span
                  className={cn(
                    "flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1 text-[10px]/3.5 font-semibold",
                    item.countClassName ??
                      (item.value === value
                        ? "bg-surface-secondary text-label"
                        : "bg-surface text-label"),
                  )}
                >
                  {item.count}
                </span>
              ) : null}
            </span>
          </button>
        </Fragment>
      ))}
    </div>
  );
}
