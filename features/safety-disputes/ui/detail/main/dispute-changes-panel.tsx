"use client";

import { SafetyMainPanel, SafetyToneDot } from "@/entities/safety";
import type { ChangeLine } from "@/shared/api/generated/models";

/**
 * What it changes (Figma 6258:102764, BAC-503): the backend's sentences on
 * what the dispute changes — the points and their time weight, the PSP
 * record, what stays on the inspection, the driver's charge, a crash's
 * preventability; what came off once decided — each with a dot: orange
 * (`warning`) while it counts against the carrier or the driver, grey
 * otherwise. The sentences wrap: they are the point, not a label. The panel
 * is left out when the backend has nothing to say.
 */
export function DisputeChangesPanel({
  changes,
  grow = false,
}: {
  changes: readonly ChangeLine[];
  /** Runs to the column's foot when stacked — it is the row's last panel. */
  grow?: boolean;
}) {
  return (
    <SafetyMainPanel name="safety-dispute-changes" title="What it changes" grow={grow}>
      <ul aria-label="What it changes" className="flex flex-col gap-2">
        {changes.map((line) => (
          <li key={line.key} className="flex items-start gap-2">
            <SafetyToneDot
              tone={line.tone === "warning" ? "warning" : "neutral"}
              className="mt-1.5"
            />
            <p className="min-w-0 text-sm/5 font-medium text-label">{line.text}</p>
          </li>
        ))}
      </ul>
    </SafetyMainPanel>
  );
}
