"use client";

import { useState } from "react";

import type { LearnerPermitRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  InfoGridCard,
  showApiErrorToast,
  showSuccessToast,
  type InfoGridItem,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconCreditCard02 } from "@/shared/ui/icons";

import {
  useDriverLicenseKind,
  useRemoveLearnerPermit,
  useSetDriverLicenseKind,
} from "../../hooks/use-driver-license-kind";
import { LICENSE_KIND_LABELS, LICENSE_KIND_SOURCE_LABELS } from "../../model/license-kind";
import { LearnerPermitDialog } from "./learner-permit-dialog";
import { LicenseKindDialog } from "./license-kind-dialog";

/** "P-123 · TX · Class A" — the parts the permit has. */
const permitTitle = (permit: LearnerPermitRead): string =>
  [
    permit.permit_number,
    permit.state,
    permit.license_class ? `Class ${permit.license_class}` : null,
  ]
    .filter(Boolean)
    .join(" · ") || "On file";

const textButtonClass = "h-auto p-0 text-sm font-medium text-primary hover:underline";

const LOADING = <span className="text-label-tertiary">…</span>;

/**
 * "License kind" (handoff safety 14 §0) as a driver Main-tab info card:
 * whether the license is a CDL or a regular one
 * (`GET /safety/drivers/{uuid}/license-kind`), where that was recorded from
 * and when (else the endorsements' suggestion), and the current commercial
 * learner's permit. With `compliance:update`: record / edit the kind
 * (`PUT …/license-kind`), add a permit or remove the current one. Renders
 * nothing without `compliance:read`.
 */
export function DriverLicenseKindCard({
  driverUuid,
  className,
}: {
  driverUuid: string;
  className?: string;
}) {
  const canRead = useCan(PERMISSIONS.COMPLIANCE_READ);
  const canUpdate = useCan(PERMISSIONS.COMPLIANCE_UPDATE);
  const read = useDriverLicenseKind(driverUuid);
  const setKind = useSetDriverLicenseKind(driverUuid);
  const removePermit = useRemoveLearnerPermit(driverUuid);

  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<LearnerPermitRead | null>(null);

  if (!canRead) return null;

  const data = read.data;
  const permit = data?.clp ?? null;
  const loading = read.isLoading;

  const kindValue = loading ? (
    LOADING
  ) : read.isError || !data ? (
    <span className="text-label-tertiary">Couldn’t load</span>
  ) : data.license_kind ? (
    LICENSE_KIND_LABELS[data.license_kind]
  ) : (
    <span className="text-accent-orange">Not recorded</span>
  );

  const sourceValue = loading
    ? LOADING
    : data?.license_kind && data.license_kind_source
      ? `${LICENSE_KIND_SOURCE_LABELS[data.license_kind_source]}${
          data.license_kind_set_at ? ` · ${formatDate(data.license_kind_set_at)}` : ""
        }`
      : data && !data.license_kind && data.suggested_kind === "cdl"
        ? "The endorsements suggest a CDL"
        : null;

  const permitCodes = permit
    ? [
        permit.endorsements?.length ? `Endorsements ${permit.endorsements.join(", ")}` : null,
        permit.restrictions?.length ? `Restrictions ${permit.restrictions.join(", ")}` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  const items: InfoGridItem[] = [
    { label: "License", value: kindValue },
    { label: "Recorded from", value: sourceValue },
    {
      label: "Learner's permit",
      value: loading ? LOADING : permit ? permitTitle(permit) : data ? "None" : null,
    },
    {
      label: "Permit expires",
      value: loading ? LOADING : permit?.expires_on ? formatDate(permit.expires_on) : null,
    },
  ];
  if (permitCodes) items.push({ label: "Permit codes", value: permitCodes, span: "full" });

  return (
    <InfoGridCard
      icon={IconCreditCard02}
      title="License kind"
      items={items}
      className={cn(className)}
      headerAction={
        canUpdate && data ? (
          <Button
            type="button"
            variant="link"
            className={textButtonClass}
            onClick={() => setEditing(true)}
          >
            {data.license_kind ? "Edit" : "Record"}
          </Button>
        ) : null
      }
    >
      {canUpdate && data ? (
        <div className="flex flex-wrap gap-4">
          {permit ? (
            <Button
              type="button"
              variant="link"
              className={textButtonClass}
              onClick={() => setRemoving(permit)}
            >
              Remove the learner&apos;s permit
            </Button>
          ) : (
            <Button
              type="button"
              variant="link"
              className={textButtonClass}
              onClick={() => setAdding(true)}
            >
              Add a learner&apos;s permit
            </Button>
          )}
        </div>
      ) : null}

      <LicenseKindDialog
        open={editing}
        onOpenChange={setEditing}
        driverUuid={driverUuid}
        isPending={setKind.isPending}
        onSubmit={(values) =>
          setKind.mutate(values, {
            onSuccess: () => {
              showSuccessToast("License kind saved.");
              setEditing(false);
            },
            onError: (error) => showApiErrorToast(error, "Couldn't save the license kind."),
          })
        }
      />

      {adding ? (
        <LearnerPermitDialog driverUuid={driverUuid} onClose={() => setAdding(false)} />
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open && !removePermit.isPending) setRemoving(null);
        }}
        title="Remove the learner's permit?"
        description="Only for a permit entered by mistake. The driver stops counting as a CLP holder unless another permit is on file."
        confirmLabel="Remove"
        variant="destructive"
        isPending={removePermit.isPending}
        onConfirm={() => {
          if (!removing) return;
          removePermit.mutate(removing.uuid, {
            onSuccess: () => {
              showSuccessToast("Learner's permit removed.");
              setRemoving(null);
            },
            onError: (error) => showApiErrorToast(error, "Couldn't remove the learner's permit."),
          });
        }}
      />
    </InfoGridCard>
  );
}
