/**
 * A typed task state's colour (`StateSpecRead.color`) as something we can draw.
 *
 * The registry's colour vocabulary could not be checked offline, so this
 * accepts both shapes it may take:
 * - a **token name** — `red`, `orange`, `amber`, `yellow`, `green`, `blue`,
 *   `violet` / `purple`, `gray` / `grey` / `neutral`, optionally written as
 *   `accent-red` or with a shade suffix (`red-500`) — mapped to our design
 *   tokens (`bg-accent-*`), so the dark palette follows;
 * - a **hex** (`#f0952b`, 3/4/6/8 digits) — drawn through an inline style, the
 *   one place a colour from data is allowed past the token rule.
 * Anything else, or nothing, gets the neutral dot.
 */
import type { CSSProperties } from "react";

export interface StateColor {
  /** The dot's token class — always set; with a hex `style` it is the fallback. */
  dotClassName: string;
  /** Only for a hex colour from the API. */
  dotStyle?: CSSProperties;
}

const NEUTRAL_DOT = "bg-label-tertiary";

/* Literal class names, so Tailwind sees every one of them. */
const TOKEN_DOT: Readonly<Record<string, string>> = {
  red: "bg-accent-red",
  orange: "bg-accent-orange",
  amber: "bg-accent-orange",
  yellow: "bg-accent-yellow",
  green: "bg-accent-green",
  blue: "bg-accent-blue",
  violet: "bg-accent-violet",
  purple: "bg-accent-violet",
  gray: NEUTRAL_DOT,
  grey: NEUTRAL_DOT,
  neutral: NEUTRAL_DOT,
};

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** `"Accent-Red-500"` → `"red"`. */
const tokenName = (color: string): string =>
  color
    .trim()
    .toLowerCase()
    .replace(/^(?:color-)?accent[-_]/, "")
    .replace(/[-_]\d+$/, "");

export function stateColor(color: string | null | undefined): StateColor {
  const raw = color?.trim();
  if (!raw) return { dotClassName: NEUTRAL_DOT };
  if (HEX.test(raw)) return { dotClassName: NEUTRAL_DOT, dotStyle: { backgroundColor: raw } };
  return { dotClassName: TOKEN_DOT[tokenName(raw)] ?? NEUTRAL_DOT };
}
