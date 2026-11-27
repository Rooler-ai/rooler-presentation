import { SafetyRailCard } from "@/entities/safety";

/** A rail panel's bullets (Figma 6058:90226): 8px apart, the disc hanging in the 21px indent. */
const BULLETS = "flex list-disc flex-col gap-2 pl-[21px]";

/**
 * The board's 412px right rail (Figma 6301:106086): who decides each kind of
 * dispute, and how a ticket's court result counts (static copy) — two white
 * panels, the second down to the page's bottom. Under the rest of the board
 * below xl.
 */
export function DisputesRail() {
  return (
    <aside className="flex min-w-0 flex-col gap-1 xl:w-[412px] xl:shrink-0">
      <SafetyRailCard variant="panel" title="Who decides">
        <ul className={BULLETS}>
          <li>
            An inspection request goes through DataQs to the state agency that did the inspection.
            FMCSA doesn’t decide it.
          </li>
          <li>
            A crash preventability review is decided by FMCSA. 21 crash types qualify, and the
            police crash report is required.
          </li>
          <li>
            A ticket is decided in court first. DataQs then records the result, with the certified
            court papers.
          </li>
        </ul>
        <p>
          DataQs has no way for Rooler to file for you: Rooler drafts the request and the package,
          you file it and enter the request number.
        </p>
      </SafetyRailCard>
      <SafetyRailCard variant="panel" title="How a ticket’s result counts" className="flex-1">
        <ul className={BULLETS}>
          <li>Dismissed with no fine, or not guilty: the violation comes off SMS and PSP.</li>
          <li>Convicted of a different charge: it stays, marked as such, at severity 1.</li>
          <li>Convicted, or dismissed with a fine: it stays as written.</li>
        </ul>
      </SafetyRailCard>
    </aside>
  );
}
