import { SafetyRailCard } from "@/entities/safety";

/** A rail panel's bullets (Figma 6058:90226): 8px apart, the disc hanging in the 21px indent. */
const BULLETS = "flex list-disc flex-col gap-2 pl-[21px]";

/**
 * The board's 412px right rail (Figma 6058:90179): how crashes count, and when
 * the driver needs a DOT test (static copy) — two white panels, the second
 * down to the page's bottom. Under the rest of the board below xl.
 */
export function CrashesRail() {
  return (
    <aside className="flex min-w-0 flex-col gap-1 xl:w-[412px] xl:shrink-0">
      <SafetyRailCard variant="panel" title="How crashes count">
        <ul className={BULLETS}>
          <li>Severity 1 for a tow-away, 2 for an injury or death. A hazmat release adds 1.</li>
          <li>Time weight 3 for the first 6 months, 2 up to a year, 1 up to 2 years.</li>
          <li>
            FMCSA divides by your power units and miles, so Rooler shows points, not a percentile.
          </li>
          <li>A crash FMCSA finds not preventable stops counting, but stays on the list.</li>
        </ul>
      </SafetyRailCard>
      <SafetyRailCard variant="panel" title="When the driver needs a DOT test" className="flex-1">
        <ul className={BULLETS}>
          <li>Someone died: always.</li>
          <li>
            Someone was treated away from the scene, and our driver got a ticket for a moving
            violation.
          </li>
          <li>A vehicle was towed, and our driver got a ticket.</li>
        </ul>
        <p>
          Alcohol within 2 hours (write down why if later; stop at 8). Drugs within 32 hours. The
          ticket counts if it comes within 8 hours for alcohol and 32 for drugs. Results go to the
          designated employer representative only; this page shows whether tests were done.
        </p>
      </SafetyRailCard>
    </aside>
  );
}
