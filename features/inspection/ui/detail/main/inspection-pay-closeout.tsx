"use client";

import { useMemo } from "react";

import {
  SafetyDotList,
  SafetyMainPanel,
  SafetyPanelEmpty,
  SafetyToneChip,
} from "@/entities/safety";
import type { InspectionRead } from "@/shared/api/generated/models";

import { payCloseoutView } from "../../../lib/inspection-main";

/**
 * Pay close-out (handoff `12-inspection-pay-and-driver-share.md` §5, Part 3
 * S1.8): report certified (if asked), driver informed, pay decided. Titled
 * and shaped on purpose unlike "Where it stands" above (the §36 vehicle-repair
 * close-out): its own panel, its own "Open"/"Done" chip, and a plain dot list
 * with a per-step pill instead of a progress bar — so the two close-outs are
 * never mistaken for one list even stacked in the same column.
 */
export function InspectionPayCloseout({ inspection }: { inspection: InspectionRead }) {
  const view = useMemo(() => payCloseoutView(inspection.pay_closeout), [inspection.pay_closeout]);

  return (
    <SafetyMainPanel
      name="inspection-main-pay-closeout"
      title="Pay close-out"
      chip={view.chip ? <SafetyToneChip label={view.chip.label} tone={view.chip.tone} /> : null}
    >
      {view.items.length === 0 ? (
        <SafetyPanelEmpty>{view.line}</SafetyPanelEmpty>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm/5 font-medium text-label-secondary">{view.line}</p>
          <SafetyDotList
            label="Pay close-out steps"
            items={view.items.map((item) => ({
              ...item,
              trailing: <SafetyToneChip label={item.pill.label} tone={item.pill.tone} />,
            }))}
          />
        </div>
      )}
    </SafetyMainPanel>
  );
}
