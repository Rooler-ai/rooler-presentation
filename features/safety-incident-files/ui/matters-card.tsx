import type { ReactNode } from "react";

import { SAFETY_TONE_CLASSES, companyHref, lossOfUseApplies } from "@/entities/safety";
import type {
  AppSafetyIncidentFilesSchemasIncidentFilesCheckRead as CheckRead,
  MatterRead,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconArrowRight } from "@/shared/ui/icons";

import {
  directionTone,
  matterAmountDisplay,
  matterFooterLine,
  matterStageLine,
  stageSegmentState,
  type StageSegmentState,
} from "../lib/incident-file-display";
import { LossOfUseBox } from "./loss-of-use-box";
import { MatterChip } from "./parts";

const SEGMENT_CLASS: Record<StageSegmentState, string> = {
  done: "bg-primary",
  current: "bg-primary",
  todo: "bg-surface-tertiary",
  skipped: "border border-dashed border-line bg-transparent",
};

interface MattersProps {
  matters: MatterRead[];
  /** The file's checks — the loss-of-use box reads its `loss_of_use` line. */
  checks: CheckRead[];
  /** claim:read — the loss-of-use box loads the claim's detail. */
  canReadClaims: boolean;
  /** claim:update — "Add loss of use". */
  canUpdate: boolean;
}

/**
 * The matters — the claims (open first, newest first), then the disputes
 * about the crash — a card each; the crash page's Matters panel lays it under
 * its own header.
 */
export function MattersList({ matters, checks, canReadClaims, canUpdate }: MattersProps) {
  const recoveryMatterCount = matters.filter(
    (matter) => matter.kind === "claim" && matter.direction === "Recovery",
  ).length;

  if (matters.length === 0)
    return <p className="text-sm/5 font-medium text-label-secondary">No matters yet.</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {matters.map((matter) => (
        <li key={matter.uuid}>
          <MatterCard
            matter={matter}
            lossOfUse={
              canReadClaims && lossOfUseApplies(matter) ? (
                <LossOfUseBox
                  matter={matter}
                  checks={checks}
                  recoveryMatterCount={recoveryMatterCount}
                  canUpdate={canUpdate}
                />
              ) : null
            }
          />
        </li>
      ))}
    </ul>
  );
}

/**
 * One matter (Figma 6184:100828): a header row on the card background — the
 * number (a link), the direction and kind chips, the money and its line on
 * the right — then the title, the stage bar (8px, done and current in the
 * primary colour) and the stage line; last the loss-of-use box, the note, the
 * text, Next · Owner and → to the claim or the dispute.
 */
function MatterCard({
  matter,
  lossOfUse,
}: {
  matter: MatterRead;
  /** The loss-of-use box, on recovery / own-equipment claims only. */
  lossOfUse: ReactNode;
}) {
  const amount = matterAmountDisplay(matter.amount, matter.direction);
  const stageLine = matterStageLine(matter);
  const href = companyHref(matter.link);
  const open = matter.kind === "dispute" ? "Open in Disputes" : "Open the claim";

  return (
    <article
      aria-label={matter.title ?? matter.number ?? matter.kind_label}
      className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface font-medium"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line bg-surface-card px-3 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {matter.number ? (
            <ScopedLink
              href={href}
              className="text-sm/5 font-semibold text-primary underline underline-offset-2 hover:no-underline"
            >
              {matter.number}
            </ScopedLink>
          ) : null}
          {matter.direction ? (
            <MatterChip label={matter.direction} tone={directionTone(matter.direction)} />
          ) : null}
          {matter.kind_label ? <MatterChip label={matter.kind_label} /> : null}
        </div>
        <div className="ms-auto flex flex-col items-end text-right">
          <span
            className={cn(
              "text-sm/5 font-semibold",
              amount.tone === "secondary" ? "text-label" : SAFETY_TONE_CLASSES[amount.tone].text,
            )}
          >
            {amount.value}
          </span>
          {amount.sub ? <span className="text-xs/4 text-label-tertiary">{amount.sub}</span> : null}
        </div>
      </header>

      {matter.title || matter.stages.length ? (
        <div className="flex flex-col gap-1.5 border-b border-line px-3 py-2">
          {matter.title ? <h3 className="text-sm/5 text-label">{matter.title}</h3> : null}
          {matter.stages.length ? (
            <div aria-hidden className="flex gap-1">
              {matter.stages.map((stage, index) => (
                <span
                  key={`${stage.name}-${index}`}
                  title={stage.name}
                  className={cn(
                    "h-2 min-w-0 flex-[0_1_100px] rounded-full",
                    SEGMENT_CLASS[stageSegmentState(stage.state, index, matter.current_index)],
                  )}
                />
              ))}
            </div>
          ) : null}
          {stageLine ? <p className="text-xs/4 text-label-tertiary">{stageLine}</p> : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-2 p-3">
        {lossOfUse}
        {matter.note ? (
          <p className="rounded-xl border border-line bg-accent-orange/10 px-3 py-2 text-xs/4 text-label">
            {matter.note}
          </p>
        ) : null}
        <div className={cn("flex gap-3", matter.text ? "items-end" : "items-center")}>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {matter.text ? (
              <p className="max-w-[600px] text-sm/5 text-label-secondary">{matter.text}</p>
            ) : null}
            <p className="text-xs/4 text-label-tertiary">{matterFooterLine(matter)}</p>
          </div>
          <Button
            asChild
            variant="outline"
            size="icon"
            className="size-9 shrink-0 rounded-xl border-line bg-surface text-label shadow-none"
          >
            <ScopedLink href={href} aria-label={open} title={open}>
              <IconArrowRight className="size-4" aria-hidden />
            </ScopedLink>
          </Button>
        </div>
      </div>
    </article>
  );
}
