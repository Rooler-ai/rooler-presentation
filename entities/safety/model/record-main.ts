import type { SafetyDeadlineState } from "../lib/deadlines";
import type { SafetyTone } from "./tone";

/*
 * What a Safety record page's Main tab draws (the panels in
 * `ui/record/safety-main-panels.tsx`). Plain types, so a feature's
 * unit-tested lib can build them without the UI in its graph.
 */

/** One figure card of the top panel: label, the 28px figure, the tertiary line. */
export interface SafetyFigureCard {
  label: string;
  value: string;
  sub: string;
  /** The sub line's colour when it warns (red for a decision past its day); tertiary by default. */
  tone?: SafetyTone;
}

/** One cell of a fact strip (the crash page's Severity · Post-accident test · …): label over value. */
export interface SafetyFactStripItem {
  label: string;
  value: string;
}

/** One Linked records tile. */
export interface SafetyLinkTile {
  key: string;
  title: string;
  sub: string;
  /** App-relative link for `ScopedLink`; null for a plain tile. */
  href: string | null;
  /** `href` is already scoped (`useEntityDetailUrlOpeners`): link it as is. */
  scoped?: boolean;
  /** Something missing: the amber tile with a red line. */
  warn: boolean;
}

/** One Deadlines row. */
export interface SafetyDeadlineRow {
  key: string;
  title: string;
  /** When, and the detail ("Oct 30 · Call Kim Doyle…", "Within 15 days of the inspection"). */
  sub?: string;
  state: SafetyDeadlineState;
  /** The right-hand pill ("Late since Oct 27"; `safetyDeadlinePill`); none when the frame has none. */
  pill?: { label: string; tone: SafetyTone } | null;
  /**
   * The dot's colour when the state's isn't the row's (the crash page: green for
   * an answered question, grey for a date that only informs). Default: red when
   * late, else amber.
   */
  dot?: SafetyTone;
}
