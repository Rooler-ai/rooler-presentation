import type { FaultRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { DetailSideCardRow } from "@/shared/ui";

import { faultDecidedLine, faultDueLine, isFaultDecided } from "../../lib/fault-decision";
import { faultBasisLine } from "../../model/fault";

/**
 * The fault decision as label → value rows: Our fault decision (the server's
 * label; undecided, the day it's due — red once overdue), Based on, What the
 * record shows (optional) and Decided by. The claim page's Fault and coverage
 * panel and the incident file's card both draw these.
 */
export function FaultDecisionRows({
  fault,
  showNote = true,
  rowClassName,
  labelClassName,
}: {
  fault: FaultRead;
  showNote?: boolean;
  rowClassName?: string;
  labelClassName?: string;
}) {
  const decided = isFaultDecided(fault);
  const due = faultDueLine(fault);
  const basis = faultBasisLine(fault.basis);
  const decidedBy = faultDecidedLine(fault);
  const row = (label: string, value: string) => (
    <DetailSideCardRow label={label} className={rowClassName} labelClassName={labelClassName}>
      {value}
    </DetailSideCardRow>
  );

  return (
    <>
      <DetailSideCardRow
        label="Our fault decision"
        className={rowClassName}
        labelClassName={labelClassName}
      >
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span>{fault.label}</span>
          {due ? (
            <span className={cn(fault.overdue ? "text-accent-red" : "text-label-secondary")}>
              {due}
            </span>
          ) : null}
        </span>
      </DetailSideCardRow>
      {decided && basis ? row("Based on", basis) : null}
      {decided && showNote && fault.note?.trim() ? row("What the record shows", fault.note) : null}
      {decided && decidedBy ? row("Decided by", decidedBy) : null}
    </>
  );
}
