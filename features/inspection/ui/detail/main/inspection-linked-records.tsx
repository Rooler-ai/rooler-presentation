"use client";

import { useMemo } from "react";

import { SafetyLinkTiles, SafetyMainPanel } from "@/entities/safety";
import type { CloseOutRead, InspectionRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useInspectionDataQsRequestsQuery } from "../../../hooks";
import { inspectionLinkTiles } from "../../../lib/inspection-main";

/**
 * Linked records (Figma 5985:72439) on the record kit's tiles: the drivers,
 * truck, trailer, load, the repairs' work orders, the DataQs requests (with
 * `dataqs:read`), and amber tiles for what doesn't add up on the report.
 */
export function InspectionLinkedRecords({
  inspection,
  closeOut,
}: {
  inspection: InspectionRead;
  closeOut: CloseOutRead | undefined;
}) {
  const { driverPageHref, truckPageHref, trailerPageHref, loadPageHref, workOrderPageHref } =
    useEntityDetailUrlOpeners();
  const canReadDataQs = useCan(PERMISSIONS.DATAQS_READ);
  const dataqs = useInspectionDataQsRequestsQuery(canReadDataQs ? inspection.uuid : null);
  const tiles = useMemo(
    () =>
      inspectionLinkTiles(inspection, closeOut, canReadDataQs ? (dataqs.data ?? []) : null, {
        driver: driverPageHref,
        truck: truckPageHref,
        trailer: trailerPageHref,
        load: loadPageHref,
        workOrder: workOrderPageHref,
      }),
    [
      inspection,
      closeOut,
      canReadDataQs,
      dataqs.data,
      driverPageHref,
      truckPageHref,
      trailerPageHref,
      loadPageHref,
      workOrderPageHref,
    ],
  );

  return (
    <SafetyMainPanel name="inspection-main-links" title="Linked records" grow>
      <SafetyLinkTiles
        tiles={tiles}
        loading={canReadDataQs && dataqs.isPending}
        emptyText="Nothing linked to this inspection."
        error={dataqs.isError ? "Couldn’t load the DataQs requests." : null}
      />
    </SafetyMainPanel>
  );
}
