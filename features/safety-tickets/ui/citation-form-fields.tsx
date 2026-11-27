"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useController, useFormContext, useWatch } from "react-hook-form";

import { useDriverLicenseKind } from "@/entities/safety";
import {
  CITATION_HANDLED_BY,
  CITATION_HANDLINGS,
  CITATION_OFFENSE_KINDS,
  type CitationFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditEntityField,
  EditSelectField,
  EditSwitchField,
  EditTextareaField,
  EditTextField,
  EditTimeField,
} from "@/shared/ui";

import {
  HANDLED_BY_LABELS,
  HANDLING_LABELS,
  OFFENSE_KIND_LABELS,
  optionsOf,
} from "../lib/citation-display";
import { digitsOnly, moneyChars, trafficSchoolRefused } from "../lib/citation-form";
import {
  COURT_TIMEZONE_FROM_STATE,
  courtZoneForState,
  courtZoneLabel,
  courtZoneOptions,
  stateNeedsCourtZone,
} from "../lib/court-time";
import { TicketFileField } from "./ticket-file-field";

const OFFENSE_KIND_OPTIONS = optionsOf(CITATION_OFFENSE_KINDS, OFFENSE_KIND_LABELS);
const HANDLED_BY_OPTIONS = optionsOf(CITATION_HANDLED_BY, HANDLED_BY_LABELS);
const LICENSE_ACTION_OPTIONS = [
  { value: "unknown", label: "Not known" },
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

/** A one-line hint under a field. */
function Hint({ children, tone = "muted" }: { children: string; tone?: "muted" | "attention" }) {
  return (
    <p
      className={
        tone === "attention"
          ? "text-[13px]/5 text-accent-orange"
          : "text-[13px]/5 text-label-secondary"
      }
    >
      {children}
    </p>
  );
}

/** A small group heading inside the modal. */
function GroupLabel({ children }: { children: string }) {
  return (
    <h3 className="pt-2 text-xs/4 font-semibold tracking-wide text-label-tertiary uppercase">
      {children}
    </h3>
  );
}

/**
 * The ticket's fields, shared by "New ticket" and "Edit ticket" (they read the
 * form from context, so both forms' value types work). The legal plan and
 * attorney pickers show for the matching "Handled by"; "Led to a license
 * action" (Yes / No / Not known) only for a personal-vehicle ticket, the one
 * case it matters (383.51). Seriousness is never asked here: Rooler
 * classifies the charge and an `unknown` one gets its own "Decide" step.
 *
 * The court's time zone defaults to the state's when the state has one; a
 * two-zone state asks for it. Traffic school isn't offered when the server
 * would refuse it (384.226: a CDL / CLP holder, or an unknown license, on a
 * ticket that isn't parking, weight or defect) — read from the driver's
 * license kind when the viewer can read it, otherwise the server's 422 says so.
 */
export function CitationFormFields({
  disabled,
  companyUuid,
  savedHandling,
  onUploadingChange,
  afterDriver,
}: {
  disabled: boolean;
  /**
   * The ticket's company: the backend checks the driver, truck, attorney and
   * owner against it, so those pickers list only its rows. Unset → unscoped.
   */
  companyUuid?: string | null;
  /** The handling already saved (edit): kept on the list even when it's no longer offered. */
  savedHandling?: string | null;
  /** The ticket photo's upload is running (the dialog holds Save). */
  onUploadingChange?: (uploading: boolean) => void;
  /** Shown right under the driver. */
  afterDriver?: ReactNode;
}) {
  const { control, getValues, setValue } = useFormContext<CitationFormValues>();
  const scope = companyUuid ? { companyUuid } : undefined;
  const inCmv = useWatch({ control, name: "in_cmv" });
  const handledBy = useWatch({ control, name: "handled_by" });
  const driverUuid = useWatch({ control, name: "driver_uuid" });
  const state = useWatch({ control, name: "state" });
  const courtDate = useWatch({ control, name: "court_date" });
  const courtTimezone = useWatch({ control, name: "court_timezone" });
  const offenseKind = useWatch({ control, name: "offense_kind" });
  const ticketFile = useController({ control, name: "ticket_file_uuid" });

  // The photo is stored on the driver it was uploaded for: a new driver drops it.
  const fileDriver = useRef(driverUuid);
  useEffect(() => {
    if (fileDriver.current === driverUuid) return;
    fileDriver.current = driverUuid;
    if (getValues("ticket_file_uuid")) setValue("ticket_file_uuid", "", { shouldDirty: true });
  }, [driverUuid, getValues, setValue]);

  // 384.226: drop "Traffic school" when the server would refuse it.
  const licenseKind = useDriverLicenseKind(driverUuid || null);
  const holder = licenseKind.data ? (licenseKind.data.holder ?? null) : undefined;
  const schoolRefused = trafficSchoolRefused(holder, offenseKind);
  const handlingOptions = useMemo(
    () =>
      optionsOf(
        CITATION_HANDLINGS.filter(
          (value) => value !== "traffic_school" || !schoolRefused || savedHandling === value,
        ),
        HANDLING_LABELS,
      ),
    [schoolRefused, savedHandling],
  );

  const zoneOptions = useMemo(() => courtZoneOptions(state, courtTimezone), [state, courtTimezone]);
  const zonePicked = Boolean(courtTimezone) && courtTimezone !== COURT_TIMEZONE_FROM_STATE;
  const stateZone = courtZoneForState(state);
  const zoneHint = zonePicked
    ? null
    : stateNeedsCourtZone(state)
      ? {
          text: `${state.toUpperCase()} has two time zones. Pick the court's, so the reminders go out on time.`,
          tone: courtDate ? ("attention" as const) : ("muted" as const),
        }
      : stateZone
        ? { text: `${courtZoneLabel(stateZone)}, from the state.`, tone: "muted" as const }
        : courtDate
          ? { text: "Enter the state or pick the court's time zone.", tone: "muted" as const }
          : null;

  return (
    <div className="flex flex-col gap-2">
      <GroupLabel>The ticket</GroupLabel>
      <EditEntityField
        control={control}
        name="driver_uuid"
        label="Driver"
        entityType="driver"
        params={scope}
        required
        disabled={disabled}
      />
      {afterDriver}
      <div className="grid grid-cols-2 gap-2">
        <EditDateField
          control={control}
          name="issued_on"
          label="Offense date"
          required
          disabled={disabled}
        />
        <EditTextField
          control={control}
          name="citation_number"
          label="Ticket number"
          disabled={disabled}
        />
      </div>
      <div className="grid grid-cols-[96px_1fr] gap-2">
        <EditTextField
          control={control}
          name="state"
          label="State"
          sanitize={(raw) =>
            raw
              .replace(/[^A-Za-z]/g, "")
              .slice(0, 2)
              .toUpperCase()
          }
          disabled={disabled}
        />
        <EditTextField
          control={control}
          name="location"
          label="Where"
          placeholder="For example I-35 mm 212"
          disabled={disabled}
        />
      </div>
      <EditTextField
        control={control}
        name="offense_text"
        label="Charge, as written"
        placeholder="For example Speeding 79/65"
        disabled={disabled}
      />
      <div className="grid grid-cols-2 gap-2">
        <EditSelectField
          control={control}
          name="offense_kind"
          label="Kind of offense"
          options={OFFENSE_KIND_OPTIONS}
          disabled={disabled}
        />
        <EditTextField
          control={control}
          name="speed_over_mph"
          label="Speeding: mph over"
          inputMode="numeric"
          sanitize={digitsOnly}
          disabled={disabled}
        />
      </div>
      <EditEntityField
        control={control}
        name="truck_uuid"
        label="Truck"
        entityType="truck"
        params={{ allowUnavailable: true, ...scope }}
        disabled={disabled}
      />
      <EditSwitchField
        control={control}
        name="in_cmv"
        label="In a commercial vehicle"
        description="Off for a ticket in a personal vehicle. It is still tracked."
        disabled={disabled}
      />
      {inCmv ? (
        <>
          <EditSwitchField
            control={control}
            name="hazmat_placarded"
            label="Hauling placarded hazmat"
            disabled={disabled}
          />
          <EditSwitchField
            control={control}
            name="passenger_cmv"
            label="A vehicle for 16 or more passengers"
            disabled={disabled}
          />
        </>
      ) : (
        <div className="flex flex-col gap-1">
          <EditSelectField
            control={control}
            name="led_to_license_action"
            label="Led to a suspension, revocation or cancellation"
            options={LICENSE_ACTION_OPTIONS}
            disabled={disabled}
          />
          <Hint>
            Only then does a personal-vehicle conviction count toward 383.51. Not known is checked
            later.
          </Hint>
        </div>
      )}
      <EditSwitchField
        control={control}
        name="oos_order_violated"
        label="Violated an out-of-service order"
        disabled={disabled}
      />
      <TicketFileField
        label="Ticket photo or scan"
        purpose="ticket_photo"
        driverUuid={driverUuid}
        value={ticketFile.field.value}
        onChange={ticketFile.field.onChange}
        onUploadingChange={onUploadingChange}
        savedLabel="The ticket photo"
        disabled={disabled}
      />

      <GroupLabel>Fine and court</GroupLabel>
      <div className="grid grid-cols-2 gap-2">
        <EditTextField
          control={control}
          name="amount"
          label="Fine"
          inputMode="decimal"
          sanitize={moneyChars}
          disabled={disabled}
        />
        <EditDateField
          control={control}
          name="response_due_on"
          label="Plead by"
          disabled={disabled}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <EditTextField control={control} name="court_name" label="Court" disabled={disabled} />
        <EditTextField
          control={control}
          name="court_phone"
          label="Court phone"
          disabled={disabled}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <EditDateField control={control} name="court_date" label="Court date" disabled={disabled} />
        <EditTimeField
          control={control}
          name="court_time"
          label="Court time (the court's clock)"
          disabled={disabled}
        />
      </div>
      <div className="flex flex-col gap-1">
        <EditSelectField
          control={control}
          name="court_timezone"
          label="Court time zone"
          options={zoneOptions}
          required={stateNeedsCourtZone(state) && Boolean(courtDate)}
          disabled={disabled}
        />
        {zoneHint ? <Hint tone={zoneHint.tone}>{zoneHint.text}</Hint> : null}
      </div>

      <GroupLabel>How it is handled</GroupLabel>
      <div className="grid grid-cols-2 gap-2">
        <EditSelectField
          control={control}
          name="handling"
          label="Handling"
          options={handlingOptions}
          disabled={disabled}
        />
        <EditSelectField
          control={control}
          name="handled_by"
          label="Handled by"
          options={HANDLED_BY_OPTIONS}
          disabled={disabled}
        />
      </div>
      {schoolRefused && savedHandling !== "traffic_school" ? (
        <Hint>
          Traffic school isn’t offered: the driver holds a CDL or CLP, or nobody recorded the
          license kind yet. Only parking, weight and defect tickets can go to traffic school.
        </Hint>
      ) : null}
      {handledBy === "legal_plan" ? (
        <div className="grid grid-cols-2 gap-2">
          <EditEntityField
            control={control}
            name="legal_plan_vendor_uuid"
            label="Legal plan"
            entityType="vendor"
            disabled={disabled}
          />
          <EditTextField
            control={control}
            name="legal_plan_case_number"
            label="Case number"
            disabled={disabled}
          />
        </div>
      ) : null}
      {handledBy === "attorney" ? (
        <EditEntityField
          control={control}
          name="attorney_contact_uuid"
          label="Attorney"
          entityType="contact_person"
          params={scope}
          disabled={disabled}
        />
      ) : null}
      <EditEntityField
        control={control}
        name="owner_user_uuid"
        label="Owner (default: the ticket settings' owner)"
        entityType="user"
        params={scope}
        disabled={disabled}
      />
      <EditTextareaField control={control} name="notes" label="Notes" disabled={disabled} />
    </div>
  );
}
