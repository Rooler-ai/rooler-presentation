"use client";

import {
  SAFETY_RECORD_SOURCE_META,
  SafetyRailCard,
  type SafetyRecordSource,
} from "@/entities/safety";
import { OutlineStatusBadge } from "@/shared/ui/outline-status-badge";

import { useFmcsaSyncStatus } from "../hooks/use-board-queries";
import { boardDescription, fmcsaDataThrough } from "../lib/board-text";
import { RailInfoTip } from "./rail-info-tip";
import { boardOutlineClass } from "./tone-classes";

const LEGEND: ReadonlyArray<{ source: SafetyRecordSource; text: string }> = [
  { source: "both", text: "Both sides agree." },
  { source: "fmcsa_only", text: "Nobody uploaded the report." },
  { source: "report_only", text: "States are measured on uploading within 21 days." },
  { source: "not_ours", text: "Charged to you; the unit isn’t yours." },
];

/**
 * Rail panel "Where this list comes from" (Figma 6481:122586): the four
 * `record_source` chips with what each means, in one bordered card; how the
 * list is put together (FMCSA, the drivers' reports, the nightly match) and
 * how far FMCSA's data goes sit in the title's info tooltip.
 */
export function SourcesRailCard() {
  const { data: syncStatus } = useFmcsaSyncStatus();
  return (
    <SafetyRailCard
      variant="panel"
      title="Where this list comes from"
      action={
        <RailInfoTip label="How this list is put together">
          <p>
            <strong className="font-semibold">FMCSA</strong> lists every inspection charged to your
            USDOT number, with VINs and violations, but no driver names.
          </p>
          <p>
            <strong className="font-semibold">Your reports</strong> are the paper copies drivers
            upload from the app. They carry the driver, the load and any ticket.
          </p>
          <p>
            Rooler matches the two by report number every night and fills in the driver from the ELD
            log or the truck assignment.
          </p>
          <p>{boardDescription(fmcsaDataThrough(syncStatus))}</p>
        </RailInfoTip>
      }
    >
      <ul className="flex flex-col rounded-2xl border border-line bg-surface-card">
        {LEGEND.map(({ source, text }) => {
          const meta = SAFETY_RECORD_SOURCE_META[source];
          return (
            <li
              key={source}
              className="flex items-start justify-between gap-3 border-b border-line px-3 py-2 last:border-b-0"
            >
              <span className="min-w-0 flex-1 text-sm/6 font-medium text-label">{text}</span>
              <OutlineStatusBadge label={meta.label} className={boardOutlineClass(meta.tone)} />
            </li>
          );
        })}
      </ul>
    </SafetyRailCard>
  );
}
