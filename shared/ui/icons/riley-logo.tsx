/**
 * Riley — the in-app AI assistant's brand (Figma 7056:87292 / 7056:87303). The
 * path data is the designer's, untouched; only the viewBox is cropped to the
 * glyphs. Both marks draw in `currentColor`.
 *
 * The brand scheme is one pair of tokens (`globals.css`): charcoal on lime, the
 * same in both themes — `bg-riley` + `text-riley-foreground`. `RileyBadge` is
 * that pair as a tile with the mark.
 */
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";

/** The "R" mark alone. Slightly wider than tall (929 × 889). */
export function RileyMark({ className, ...props }: ComponentProps<"svg">) {
  return (
    <svg
      viewBox="225 162 929.1 889.34"
      fill="currentColor"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M225 165.522L226.677 514.214L297.115 515.975L225 588.178L226.677 1051.34H491.656V637.488L783.469 1049.58H1154.1L880.74 641.01L1115.53 459.62L1107.15 313.452L1083.67 255.337L1045.09 206.027L998.135 174.327L951.177 162H649.302L491.656 320.496L489.979 163.761L225 165.522ZM297.115 514.214L489.979 322.257L493.333 415.594L820.365 413.833L838.812 417.355L853.906 426.16L870.677 447.293L875.708 461.382L877.385 632.205L491.656 637.488L489.979 515.975L297.115 514.214Z"
      />
    </svg>
  );
}

/**
 * The "Riley" wordmark (3138 × 1065, the "y" descends below the baseline). Give
 * it a height; the width follows. Labelled "Riley" unless hidden by the caller.
 */
export function RileyWordmark({ className, ...props }: ComponentProps<"svg">) {
  return (
    <svg
      viewBox="168 1541 3137.82 1065.45"
      fill="currentColor"
      role="img"
      aria-label="Riley"
      className={cn("w-auto shrink-0", className)}
      {...props}
    >
      <g fillRule="evenodd" clipRule="evenodd">
        <path d="M1154.12 1808.68V2428.58H1367.11V1808.68H1154.12Z" />
        <path d="M1769.61 1845.66L1744.46 1902.02V2148.57L1935.65 1972.46H2235.84L2267.71 2002.4L2266.03 2102.78H1811.54L1744.46 2162.66L1746.14 2321.15L1788.06 2389.83L1868.56 2428.58H2458.9V2254.23L1957.45 2252.47L1959.13 2132.72H2458.9L2457.22 1903.78L2435.42 1847.43L2401.88 1808.68L2343.18 1780.51H1873.59L1818.25 1801.64L1769.61 1845.66Z" />
        <path d="M3280.67 1792.83L3248.8 1778.74H3045.87V2039.38L2941.9 2199.64L2720.52 1780.51H2489.08L2686.98 2224.29L2931.83 2226.06L2675.24 2483.17V2606.45H3008.98L3010.66 2388.07L3305.82 2041.14L3304.15 1840.38L3280.67 1792.83Z" />
        <path d="M1449.29 1541L1447.61 2428.58H1662.28V1541H1449.29Z" />
        <path d="M1367.11 1541L1358.73 1542.76H1155.8V1750.57L1367.11 1748.81V1541Z" />
        <path d="M168 1544.52L169.677 1893.21L240.115 1894.97L168 1967.18L169.677 2430.34H434.656V2016.49L726.469 2428.58H1097.1L823.74 2020.01L1058.53 1838.62L1050.15 1692.45L1026.67 1634.34L988.094 1585.03L941.135 1553.33L894.177 1541H592.302L434.656 1699.5L432.979 1542.76L168 1544.52ZM240.115 1893.21L432.979 1701.26L436.333 1794.59L763.365 1792.83L781.812 1796.35L796.906 1805.16L813.677 1826.29L818.708 1840.38L820.385 2011.21L434.656 2016.49L432.979 1894.97L240.115 1893.21Z" />
      </g>
    </svg>
  );
}

/**
 * The mark on its brand tile — Riley's avatar. Size it with a `size-*` class
 * (and a radius, if not the default); the mark takes half the tile.
 */
export function RileyBadge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg bg-riley text-riley-foreground",
        className,
      )}
      {...props}
    >
      <RileyMark className="w-1/2" />
    </span>
  );
}
