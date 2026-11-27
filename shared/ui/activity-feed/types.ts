import type { ComponentType, ReactNode } from "react";

/**
 * The glyph's colour — by the entry's state, not its kind: primary while
 * nothing is wrong, green once done, orange when it needs someone.
 */
export type ActivityFeedTone = "neutral" | "done" | "attention";

/** A header-band pill — a label, or a red state such as "Overdue". */
export interface ActivityFeedTag {
  label: string;
  tone?: "neutral" | "danger";
}

/** One row of `ActivityFeedList`: the rail's glyph and the card beside it. */
export interface ActivityFeedItem {
  key: string;
  /** The 16px glyph in the rail's 32px circle. */
  icon: ComponentType<{ className?: string }>;
  /** What a screen reader hears for the glyph ("Call", "Status change"). */
  iconLabel: string;
  tone: ActivityFeedTone;
  /** The card — usually an `ActivityEntryCard`. */
  content: ReactNode;
}

/** One chip of the feed's filter (the frame's TapBar), with its count. */
export interface ActivityFeedFilter<TValue extends string = string> {
  value: TValue;
  label: string;
  count: number;
}
