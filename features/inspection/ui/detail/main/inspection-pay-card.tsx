"use client";

import { useMemo } from "react";

import { SafetyDotList, SafetyMainPanel, SafetyPanelEmpty } from "@/entities/safety";
import type { InspectionRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";

import { inspectionPayDecisionRows } from "../../../lib/inspection-main";

/**
 * Pay (Figma n/a, handoff `12-inspection-pay-and-driver-share.md` §5): the
 * inspection's clean bonus, violation charge, late-report charge and
 * reversals (`pay_decisions[]`) — each row opens its full decision on Safety
 * › Pay decisions (`?decision=`), where it's actually approved, waived or
 * reversed. This card never computes or decides money itself. Kept as its
 * own section, apart from "Where it stands" (the §36 repair close-out).
 * `pay_decision:read`; renders nothing for anyone without it.
 */
export function InspectionPayCard({ inspection }: { inspection: InspectionRead }) {
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  const rows = useMemo(() => inspectionPayDecisionRows(inspection), [inspection]);

  if (!canRead) return null;

  return (
    <SafetyMainPanel name="inspection-main-pay" title="Pay">
      {rows.length === 0 ? (
        <SafetyPanelEmpty>No pay decisions on this inspection.</SafetyPanelEmpty>
      ) : (
        <SafetyDotList
          label="Pay decisions"
          items={rows.map((row) => ({
            key: row.uuid,
            title: row.title,
            sub: row.sub,
            tone: row.tone,
            trailing: (
              <ScopedLink
                href={`/safety/pay-decisions?decision=${row.uuid}`}
                className="text-sm font-medium text-primary underline [text-underline-position:from-font]"
              >
                {row.statusLabel}
              </ScopedLink>
            ),
          }))}
        />
      )}
    </SafetyMainPanel>
  );
}
