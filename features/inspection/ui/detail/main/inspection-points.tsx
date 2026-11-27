"use client";

import { useMemo, useState } from "react";

import {
  SafetyMainPanel,
  SafetyPanelEmpty,
  SafetyToneChip,
  safetyPanelButtonClass,
} from "@/entities/safety";
import type { InspectionRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DetailSideCardRow } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconPlus } from "@/shared/ui/icons";

import { useInspectionDataQsRequestsQuery } from "../../../hooks";
import { sortDataQsRequests } from "../../../lib/dataqs";
import { smsRows } from "../../../lib/inspection-main";
import { DataQsChallengeDialog, DataQsRequestDrawer, DataQsRequestRow } from "../../dataqs";

/**
 * DataQs and points (the frame's fourth panel, plan Q1): what the inspection
 * does to the SMS score — points today by BASIC, when the weight drops, when
 * it leaves the record — then its DataQs requests (`dataqs:read`; one opens
 * its panel) and "Challenge in DataQs" (`dataqs:write`), which drafts one.
 */
export function InspectionPoints({ inspection }: { inspection: InspectionRead }) {
  const canReadDataQs = useCan(PERMISSIONS.DATAQS_READ);
  const canWriteDataQs = useCan(PERMISSIONS.DATAQS_WRITE);
  const dataqs = useInspectionDataQsRequestsQuery(canReadDataQs ? inspection.uuid : null);
  const requests = useMemo(() => sortDataQsRequests(dataqs.data ?? []), [dataqs.data]);
  const { rows, chip } = useMemo(() => smsRows(inspection), [inspection]);
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [openUuid, setOpenUuid] = useState<string | null>(null);

  return (
    <SafetyMainPanel
      name="inspection-main-points"
      title="DataQs and points"
      chip={chip ? <SafetyToneChip label={chip.label} tone={chip.tone} /> : null}
      footer={
        canWriteDataQs ? (
          <Button
            variant="outline"
            className={safetyPanelButtonClass}
            onClick={() => setChallengeOpen(true)}
          >
            <IconPlus aria-hidden />
            Challenge in DataQs
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-3">
        {rows.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {rows.map((row) => (
              <DetailSideCardRow
                key={row.label}
                label={row.label}
                className="gap-2"
                labelClassName="w-36"
              >
                {row.value}
              </DetailSideCardRow>
            ))}
          </div>
        ) : (
          <SafetyPanelEmpty>No SMS points on this inspection.</SafetyPanelEmpty>
        )}
        {canReadDataQs ? (
          dataqs.isPending ? (
            <Skeleton className="h-14 w-full rounded-xl" />
          ) : dataqs.isError ? (
            <SafetyPanelEmpty>Couldn’t load the DataQs requests.</SafetyPanelEmpty>
          ) : requests.length > 0 ? (
            <ul
              aria-label="DataQs requests"
              className="flex flex-col divide-y divide-line rounded-xl border border-line"
            >
              {requests.map((request) => (
                <li key={request.uuid}>
                  <DataQsRequestRow request={request} onOpen={() => setOpenUuid(request.uuid)} />
                </li>
              ))}
            </ul>
          ) : (
            <SafetyPanelEmpty>Nothing challenged in DataQs.</SafetyPanelEmpty>
          )
        ) : null}
      </div>

      {canWriteDataQs ? (
        <DataQsChallengeDialog
          open={challengeOpen}
          onOpenChange={setChallengeOpen}
          inspectionUuid={inspection.uuid}
          onCreated={(request) => setOpenUuid(request.uuid)}
        />
      ) : null}
      <DataQsRequestDrawer requestUuid={openUuid} onClose={() => setOpenUuid(null)} />
    </SafetyMainPanel>
  );
}
