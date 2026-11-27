"use client";

import { useEffect, useId, useMemo, useState } from "react";

import {
  CompensationsSection,
  useCompensationsQuery,
  useDecisionLockedCompensationsByUuid,
} from "@/entities/compensations";
import {
  SafetyInlineError,
  SafetyLocationCard,
  SafetyNextActionCard,
  SafetyNextActionDialog,
  SafetyRecordRail,
  SafetyRecordRailCard,
  reportWriteError,
} from "@/entities/safety";
import type {
  CloseOutRead,
  InspectionLinkUpdate,
  InspectionRead,
} from "@/shared/api/generated/models";
import { useGeocodedAddress } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  CompanyBadge,
  DetailSideCard,
  DetailSideCardRow,
  EntitySelect,
  FormModal,
  FormModalFooter,
  ScopedLink,
  TruncatedText,
  showSuccessToast,
  useShowCompanyColumn,
} from "@/shared/ui";
import { IconEdit02 } from "@/shared/ui/icons";

import { useInspectionDataQsRequestsQuery, useUpdateInspectionMutation } from "../../../hooks";
import {
  inspectionFinancialRows,
  inspectionInfoRows,
  inspectionPlace,
  nextActionView,
  type RailRow,
} from "../../../lib/inspection-main";

/**
 * The inspection page's rail (Figma 5985:72487): Inspection info, Location,
 * Financials and Next action, each its own card with its own error boundary,
 * the last running to the bottom. DataQs and driver charges are read only by those
 * who may; the Owner row's ✎ and the Next action card write with
 * `inspection:update` (BAC-476); Financials' ✎ opens the driver charges and
 * payments (`CompensationsSection`).
 */
export function InspectionRail({
  inspection,
  closeOut,
}: {
  inspection: InspectionRead;
  closeOut: CloseOutRead | undefined;
}) {
  return (
    <SafetyRecordRail>
      <SafetyRecordRailCard name="inspection-info">
        <InspectionInfo inspection={inspection} closeOut={closeOut} />
      </SafetyRecordRailCard>
      <SafetyRecordRailCard name="inspection-location">
        <InspectionLocation inspection={inspection} />
      </SafetyRecordRailCard>
      <SafetyRecordRailCard name="inspection-financials">
        <InspectionFinancials inspection={inspection} closeOut={closeOut} />
      </SafetyRecordRailCard>
      <SafetyRecordRailCard name="inspection-next-action" grow>
        <InspectionNextAction inspection={inspection} />
      </SafetyRecordRailCard>
    </SafetyRecordRail>
  );
}

/** One label → value row; a row with an `href` opens it (the clean bonus's pay decision). */
function Row({ row }: { row: RailRow }) {
  return (
    <DetailSideCardRow label={row.label} className="items-start">
      {row.href ? (
        <ScopedLink
          href={row.href}
          className="text-primary underline [text-underline-position:from-font]"
        >
          <TruncatedText lines={2}>{row.value}</TruncatedText>
        </ScopedLink>
      ) : (
        <TruncatedText lines={2}>{row.value}</TruncatedText>
      )}
    </DetailSideCardRow>
  );
}

function InspectionInfo({
  inspection,
  closeOut,
}: {
  inspection: InspectionRead;
  closeOut: CloseOutRead | undefined;
}) {
  const canReadDataQs = useCan(PERMISSIONS.DATAQS_READ);
  const dataqs = useInspectionDataQsRequestsQuery(canReadDataQs ? inspection.uuid : null);
  // Across several companies the card names the carrier; one company says it already.
  const showCompany = useShowCompanyColumn();
  const rows = useMemo(
    () => inspectionInfoRows(inspection, closeOut, canReadDataQs ? (dataqs.data ?? []) : null),
    [inspection, closeOut, canReadDataQs, dataqs.data],
  );
  return (
    <DetailSideCard title="Inspection info" contentClassName="gap-1.5">
      {showCompany ? (
        <DetailSideCardRow label="Company">
          <CompanyBadge company={inspection.company} />
        </DetailSideCardRow>
      ) : null}
      {rows.map((row) =>
        row.key === "owner" ? (
          <OwnerRow key="owner" inspection={inspection} value={row.value} />
        ) : (
          <Row key={row.label} row={row} />
        ),
      )}
    </DetailSideCard>
  );
}

/** The Owner row (BAC-477): the name, or "Nobody yet"; the ✎ opens the staff picker. */
function OwnerRow({ inspection, value }: { inspection: InspectionRead; value: string }) {
  const canUpdate = useCan(PERMISSIONS.INSPECTION_UPDATE);
  const [open, setOpen] = useState(false);
  return (
    <DetailSideCardRow label="Owner" className="items-start">
      <span className="flex min-w-0 items-center gap-1.5">
        <TruncatedText lines={2} className={inspection.owner ? undefined : "text-label-tertiary"}>
          {value}
        </TruncatedText>
        {canUpdate ? (
          <button
            type="button"
            aria-label="Change the owner"
            title="Change the owner"
            onClick={() => setOpen(true)}
            className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-primary outline-none hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-ring"
          >
            <IconEdit02 className="size-4" aria-hidden />
          </button>
        ) : null}
      </span>
      {canUpdate ? (
        <OwnerDialog inspection={inspection} open={open} onOpenChange={setOpen} />
      ) : null}
    </DetailSideCardRow>
  );
}

/**
 * Who answers for the inspection: a staff member of its company (the picker
 * is scoped to it; anyone else is a 422 the server words, shown inline).
 * "None" clears the owner.
 */
function OwnerDialog({
  inspection,
  open,
  onOpenChange,
}: {
  inspection: InspectionRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const fieldId = useId();
  const update = useUpdateInspectionMutation();
  const [owner, setOwner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const currentOwner = inspection.owner?.uuid ?? null;

  useEffect(() => {
    if (!open) return;
    setOwner(currentOwner);
    setError(null);
  }, [open, currentOwner]);

  const save = () => {
    if (owner === currentOwner) {
      onOpenChange(false);
      return;
    }
    update.mutate(
      { uuid: inspection.uuid, payload: { owner_user_uuid: owner } },
      {
        onSuccess: () => {
          showSuccessToast(owner ? "Owner changed" : "Owner cleared");
          onOpenChange(false);
        },
        onError: (e) => reportWriteError(e, "Couldn't change the owner", setError),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!update.isPending) onOpenChange(next);
      }}
      title="Owner"
      footer={
        <FormModalFooter
          onCancel={() => onOpenChange(false)}
          onSubmit={save}
          isPending={update.isPending}
        />
      }
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor={fieldId} className="text-[13px]/5 text-label-secondary">
          Who answers for this inspection
        </label>
        <EntitySelect
          entityType="user"
          triggerId={fieldId}
          value={owner}
          onChange={setOwner}
          allowNone
          placeholder="Nobody yet"
          params={{ companyUuid: inspection.company.uuid }}
          className="min-h-11 rounded-lg border-line bg-surface-secondary text-sm"
        />
        <p className="text-xs/4 text-label-tertiary">
          Staff who work in {inspection.company.name}.
        </p>
        <SafetyInlineError>{error}</SafetyInlineError>
      </div>
    </FormModal>
  );
}

/**
 * Next action (Figma 5985:72530, BAC-478) on the kit's card: the follow-up set
 * by hand (Mark done clears it — both fields `null`), else the server's
 * earliest deadline with where it comes from; the ✎ sets or changes the
 * hand-set one.
 */
function InspectionNextAction({ inspection }: { inspection: InspectionRead }) {
  const canUpdate = useCan(PERMISSIONS.INSPECTION_UPDATE);
  const update = useUpdateInspectionMutation();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const view = useMemo(() => nextActionView(inspection), [inspection]);

  const patch = (
    payload: InspectionLinkUpdate,
    done: string,
    failed: string,
    inline?: (message: string) => void,
  ) =>
    update.mutate(
      { uuid: inspection.uuid, payload },
      {
        onSuccess: () => {
          showSuccessToast(done);
          setOpen(false);
        },
        onError: (e) => reportWriteError(e, failed, inline),
      },
    );

  return (
    <>
      <SafetyNextActionCard
        action={view}
        canUpdate={canUpdate}
        busy={update.isPending}
        onEdit={() => {
          setError(null);
          setOpen(true);
        }}
        onDone={() =>
          patch(
            { next_action_date: null, next_action_text: null },
            "Follow-up done",
            "Couldn't mark it done",
          )
        }
      />
      {canUpdate ? (
        <SafetyNextActionDialog
          open={open}
          onOpenChange={setOpen}
          initial={
            view?.manual ? { date: view.date, text: inspection.next_action_text ?? null } : null
          }
          onSubmit={(values) =>
            patch(
              { next_action_date: values.date, next_action_text: values.text || null },
              "Follow-up scheduled",
              "Couldn't save the follow-up",
              setError,
            )
          }
          isPending={update.isPending}
          error={error}
        />
      ) : null}
    </>
  );
}

function InspectionLocation({ inspection }: { inspection: InspectionRead }) {
  const place = inspectionPlace(inspection);
  // The report stores an address, not a point: the pin comes from geocoding it.
  const { point, isResolving } = useGeocodedAddress(place.copy);
  return (
    <SafetyLocationCard
      latitude={point?.lat}
      longitude={point?.lng}
      resolving={isResolving}
      line={place.line}
      sub={place.sub}
      copyText={place.copy}
    />
  );
}

function InspectionFinancials({
  inspection,
  closeOut,
}: {
  inspection: InspectionRead;
  closeOut: CloseOutRead | undefined;
}) {
  const canReadPayroll = useCan(PERMISSIONS.AP_PAYROLL_READ);
  const charges = useCompensationsQuery("inspection", canReadPayroll ? inspection.uuid : null);
  const rows = useMemo(
    () =>
      inspectionFinancialRows(inspection, closeOut, canReadPayroll ? (charges.data ?? []) : null),
    [inspection, closeOut, canReadPayroll, charges.data],
  );
  const [chargesOpen, setChargesOpen] = useState(false);
  return (
    <DetailSideCard
      title="Financials"
      divider={false}
      contentClassName="gap-1.5"
      action={
        canReadPayroll ? (
          <button
            type="button"
            aria-label="Driver charges and payments"
            title="Driver charges and payments"
            onClick={() => setChargesOpen(true)}
            className="flex size-6 cursor-pointer items-center justify-center rounded-md text-primary hover:bg-surface-secondary"
          >
            <IconEdit02 className="size-5" aria-hidden />
          </button>
        ) : null
      }
    >
      {rows.map((row) => (
        <Row key={row.label} row={row} />
      ))}
      {canReadPayroll ? (
        <FormModal
          open={chargesOpen}
          onOpenChange={setChargesOpen}
          title="Driver charges and payments"
          size="lg"
        >
          <InspectionCompensations inspection={inspection} />
        </FormModal>
      ) : null}
    </DetailSideCard>
  );
}

/**
 * The inspection's charges and payments; rows a pay decision wrote (its
 * `pay_decisions`, handoff 12 §7) show no Edit / Delete.
 */
function InspectionCompensations({ inspection }: { inspection: InspectionRead }) {
  const decisionUuids = useMemo(
    () => (inspection.pay_decisions ?? []).map((decision) => decision.uuid),
    [inspection.pay_decisions],
  );
  const locked = useDecisionLockedCompensationsByUuid(decisionUuids);
  return (
    <CompensationsSection
      source="inspection"
      sourceUuid={inspection.uuid}
      lockedCompensationUuids={locked}
      defaultDriver={
        inspection.first_driver
          ? { uuid: inspection.first_driver.uuid, name: inspection.first_driver.full_name }
          : null
      }
    />
  );
}
