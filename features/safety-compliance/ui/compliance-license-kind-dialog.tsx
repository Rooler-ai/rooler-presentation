"use client";

import { LicenseKindDialog } from "@/entities/safety";
import type { ComplianceItemRead } from "@/shared/api/generated/models";
import { showApiErrorToast } from "@/shared/ui";

import { useRunComplianceAction } from "../hooks/use-compliance-mutations";

/** The board command that records a driver's license kind (`SetLicenseKindBody`). */
export const SET_LICENSE_KIND_ACTION = "set_license_kind";

/**
 * `set_license_kind` on `license_kind_unknown` / `cdl_required_for_truck`
 * (handoff safety 14 §0): the shared license-kind dialog, pre-filled from the
 * driver's `GET …/license-kind`, submitting the board command
 * (`{license_kind, source}`) so the item resolves with it. The toast and the
 * next item are the hook's.
 */
export function ComplianceLicenseKindDialog({
  item,
  onClose,
  onNextItem,
}: {
  item: ComplianceItemRead;
  onClose: () => void;
  onNextItem: (next: ComplianceItemRead) => void;
}) {
  const run = useRunComplianceAction(onNextItem);
  const driverUuid = item.subject.type === "driver" ? (item.subject.uuid ?? "") : "";
  return (
    <LicenseKindDialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      driverUuid={driverUuid}
      context={`${item.title} · ${item.subject.label}`}
      isPending={run.isPending}
      onSubmit={(body) =>
        run.mutate(
          {
            itemUuid: item.uuid,
            actionKey: SET_LICENSE_KIND_ACTION,
            request: { type: "json", body: { ...body } },
          },
          {
            onSuccess: onClose,
            onError: (error) => showApiErrorToast(error, "Couldn't save the license kind."),
          },
        )
      }
    />
  );
}
