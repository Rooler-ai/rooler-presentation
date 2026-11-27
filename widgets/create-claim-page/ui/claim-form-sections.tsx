"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form";
import { APIProvider } from "@vis.gl/react-google-maps";

import {
  CLAIM_DIRECTION_OPTIONS,
  CLAIM_INJURY_COVERAGE_OPTIONS,
  CLAIM_INJURY_EMPLOYMENT_OPTIONS,
  CLAIM_TYPE_OPTIONS,
  claimStartStageOptions,
  isCargoClaimType,
  isDriverInjuryClaimType,
  useClaimWorkflowTemplatesQuery,
  useNextClaimNumberQuery,
} from "@/features/claims";
import { useCrashDetailQuery } from "@/features/safety-crashes";
import { env } from "@/shared/config/env";
import { useDebouncedValue } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import {
  EditDateField,
  EditEntityField,
  EditSelectField,
  EditSwitchField,
  EditTextField,
  EditTimeField,
  FloatingLabel,
  PlacesAutocomplete,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { ComboboxSelector } from "@/shared/ui/components/combobox-selector";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import type { ManualClaimFormValues } from "../model/claim-create-forms";
import { crashFileLabel, useClaimFileOptions } from "../model/use-claim-file-options";

type FormControlProp = { control: Control<ManualClaimFormValues> };

const plain = (options: ReadonlyArray<{ value: string; label: string }>) =>
  options.map(({ value, label }) => ({ value, label }));

const DIRECTION_OPTIONS = plain(CLAIM_DIRECTION_OPTIONS);
const TYPE_OPTIONS = plain(CLAIM_TYPE_OPTIONS);
const EMPLOYMENT_OPTIONS = plain(CLAIM_INJURY_EMPLOYMENT_OPTIONS);
const COVERAGE_OPTIONS = plain(CLAIM_INJURY_COVERAGE_OPTIONS);

/**
 * Group heading inside a section: a 16px semibold label, then a hairline
 * filling the rest of the row — the same grouping the inspection wizard uses.
 *
 * `w-full` is load-bearing: the card lays its children out with `items-start`
 * (so the tab switcher keeps its own width), which would otherwise shrink every
 * group down to its widest field's text.
 */
function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex w-full flex-col gap-2">
      <div className="flex items-center gap-3">
        <h3 className="shrink-0 text-base/5 font-semibold text-label">{title}</h3>
        <span className="h-px min-w-0 flex-1 bg-line" />
      </div>
      <div className="flex w-full flex-col gap-2">{children}</div>
    </section>
  );
}

/**
 * Two fields on one row, 8px apart. Two `minmax(0, 1fr)` tracks rather than a
 * flex row: `flex-1` still lets a child's content widen its half. Tracks split
 * the row evenly whatever sits in them.
 */
function Row({ children }: { children: ReactNode }) {
  return <div className="grid w-full grid-cols-2 gap-2">{children}</div>;
}

/** A muted line under a field. */
function Hint({ children }: { children: ReactNode }) {
  return <p className="text-xs text-label-secondary">{children}</p>;
}

/**
 * Under the Company field while several companies are selected and none is
 * picked: why the drivers, units and file pickers are still off.
 */
export function CompanyFirstHint({ companyUuid }: { companyUuid: string | null }) {
  if (companyUuid) return null;
  return <Hint>Choose the company first — drivers and equipment are listed per company.</Hint>;
}

/**
 * Where the incident happened. The address picker writes `lat`/`lng` alongside
 * the label, since the backend only stores a location when it has coordinates.
 */
function LocationField({
  control,
  setValue,
}: FormControlProp & { setValue: UseFormSetValue<ManualClaimFormValues> }) {
  return (
    <FormField
      control={control}
      name="full_address"
      render={({ field }) => (
        <FormItem className="group relative min-w-0 flex-1">
          <FloatingLabel floated={Boolean(field.value)}>Location</FloatingLabel>
          <FormControl>
            <APIProvider apiKey={env.googleMapsApiKey ?? ""}>
              <PlacesAutocomplete
                value={field.value ?? ""}
                placeholder=""
                className={cn(
                  floatingFieldInputClassName,
                  field.value && floatingFieldFloatedPadding,
                )}
                onSelect={({ lat, lng, label }) => {
                  setValue("lat", lat);
                  setValue("lng", lng);
                  field.onChange(label);
                }}
                onClear={() => {
                  setValue("lat", null);
                  setValue("lng", null);
                  field.onChange("");
                }}
              />
            </APIProvider>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/**
 * The file the claim joins (`file_ref`): one of the company's crashes, searched
 * on the server, or the incident file the page was opened from. A crash or file
 * given in the URL is shown by name even when the first page doesn't list it.
 */
function FileField({ control, companyUuid }: FormControlProp & { companyUuid: string | null }) {
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);
  const { options, isLoading } = useClaimFileOptions(companyUuid, search);
  const value = useWatch({ control, name: "file_ref" }) ?? "";

  const crashUuid = value.startsWith("crash:") ? value.slice("crash:".length) : "";
  const listed = options.some((option) => option.value === value);
  const { data: crash } = useCrashDetailQuery(crashUuid, Boolean(crashUuid) && !listed);

  const allOptions = useMemo(() => {
    if (!value || listed) return options;
    const label = value.startsWith("file:")
      ? "The incident file this claim was opened from"
      : crash
        ? crashFileLabel(crash)
        : "Crash";
    return [{ value, label }, ...options];
  }, [crash, listed, options, value]);

  return (
    <FormField
      control={control}
      name="file_ref"
      render={({ field }) => (
        <FormItem className="group relative min-w-0 flex-1">
          <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
            File
          </FloatingLabel>
          <FormControl>
            <ComboboxSelector
              value={field.value || null}
              onChange={(next) => field.onChange(next ?? "")}
              options={allOptions}
              placeholder=""
              searchPlaceholder="Search crashes…"
              emptyMessage="No crashes found."
              onSearch={setSearchInput}
              isLoading={isLoading}
              allowNone
              disabled={!companyUuid}
              className={cn(
                floatingFieldSelectClassName,
                field.value && floatingFieldFloatedPadding,
              )}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/**
 * "Entered late? Start at…" (handoff 27): a claim entered after the fact
 * starts at a later stage of its kind's template; the stages before it are
 * skipped. Offered once the kind is picked and its template has later stages.
 */
function StartStageFields({
  control,
  companyUuid,
}: FormControlProp & { companyUuid: string | null }) {
  const claimType = useWatch({ control, name: "claim_type" });
  const direction = useWatch({ control, name: "direction" });
  const enteredLate = useWatch({ control, name: "entered_late" });
  const { data: templates } = useClaimWorkflowTemplatesQuery(companyUuid);
  const stageOptions = useMemo(
    () => claimStartStageOptions(templates, claimType, direction),
    [templates, claimType, direction],
  );
  if (stageOptions.length === 0) return null;

  return (
    <Row>
      <EditSwitchField control={control} name="entered_late" label="Entered late?" />
      {enteredLate ? (
        <EditSelectField
          control={control}
          name="start_stage_key"
          label="Start at…"
          options={stageOptions}
          required
        />
      ) : (
        <span />
      )}
    </Row>
  );
}

/**
 * The claim's own identity (Figma 2602:50291) — the only block the design
 * leaves unheaded, because it is what the page is about.
 */
export function ClaimSection({
  control,
  companyUuid,
}: FormControlProp & { companyUuid: string | null }) {
  const { data: nextNumber } = useNextClaimNumberQuery(companyUuid);
  return (
    <div className="flex w-full flex-col gap-2">
      <Row>
        <EditTextField control={control} name="external_number" label="Claim ID" />
        <EditSelectField
          control={control}
          name="claim_type"
          label="Type"
          options={TYPE_OPTIONS}
          required
        />
      </Row>
      {/* Rooler numbers every claim; a number typed here is the customer's own
          reference (`external_number`). */}
      <Hint>
        {nextNumber
          ? `This claim gets ${nextNumber}. A number you type is kept as your reference.`
          : "Rooler numbers the claim. A number you type is kept as your reference."}
      </Hint>
      <Row>
        <EditSelectField
          control={control}
          name="direction"
          label="Direction"
          options={DIRECTION_OPTIONS}
        />
        <EditTextField control={control} name="title" label="Title" />
      </Row>
      <FileField control={control} companyUuid={companyUuid} />
      <StartStageFields control={control} companyUuid={companyUuid} />
    </div>
  );
}

/** When the incident happened, when it is looked at next, and where. */
export function IncidentSection({
  control,
  setValue,
}: FormControlProp & { setValue: UseFormSetValue<ManualClaimFormValues> }) {
  const isCargo = isCargoClaimType(useWatch({ control, name: "claim_type" }));

  return (
    <FieldGroup title="Incident">
      <Row>
        <EditDateField control={control} name="incident_date" label="Incident date" required />
        {/* Optional: without it the claim keeps the day alone. */}
        <EditTimeField control={control} name="incident_time" label="Incident time" />
      </Row>
      <Row>
        <EditDateField control={control} name="next_action_date" label="Next action date" />
        {/* A cargo claim without a crash joins this load's cargo file. */}
        <EditEntityField control={control} name="load_uuid" label="Load" entityType="load" />
      </Row>
      <LocationField control={control} setValue={setValue} />
      {isCargo ? (
        <>
          <Row>
            <EditDateField control={control} name="received_at" label="Date received" required />
            <span />
          </Row>
          <Hint>
            Starts the 30-day acknowledgment and 120-day decision clock (49 CFR 370.5, 370.9)
          </Hint>
        </>
      ) : null}
    </FieldGroup>
  );
}

/**
 * Who was driving and what they were driving. Both seats are offered because a
 * claim lists a driver on either one; that is also how the driver detail page's
 * Safety tab finds a driver's claims.
 *
 * Every picker lists the claim's company only (`companyUuid`) — a driver or a
 * unit of another company, or in the pool, is a 400 — and stays disabled until
 * that company is chosen (`null` under several selected companies).
 */
export function DriversEquipmentSection({
  control,
  companyUuid,
}: FormControlProp & { companyUuid: string | null }) {
  const scoped = { companyUuid };
  // A claim records the unit that was involved — one already out with a
  // driver is the normal case, not an unpickable one.
  const unitParams = { companyUuid, allowUnavailable: true };
  const disabled = !companyUuid;
  return (
    <FieldGroup title="Drivers & equipment">
      <Row>
        <EditEntityField
          control={control}
          name="first_driver_uuid"
          label="First driver"
          entityType="driver"
          params={scoped}
          disabled={disabled}
        />
        <EditEntityField
          control={control}
          name="second_driver_uuid"
          label="Second driver"
          entityType="driver"
          params={scoped}
          disabled={disabled}
        />
      </Row>
      <Row>
        <EditEntityField
          control={control}
          name="truck_uuid"
          label="Truck"
          entityType="truck"
          params={unitParams}
          disabled={disabled}
        />
        <EditEntityField
          control={control}
          name="trailer_uuid"
          label="Trailer"
          entityType="trailer"
          params={unitParams}
          disabled={disabled}
        />
      </Row>
    </FieldGroup>
  );
}

/**
 * Driver injury (BAC-563 #22): what happened and where the driver was treated, a
 * hospital stay, employee or owner-operator (prefilled from the driver's
 * contract) and who covers the driver. Left blank, employee and coverage come from
 * the driver's contract on the backend.
 */
export function InjurySection({ control }: FormControlProp) {
  const isInjury = isDriverInjuryClaimType(useWatch({ control, name: "claim_type" }));
  if (!isInjury) return null;
  return (
    <FieldGroup title="Injury">
      <Row>
        <EditTextField control={control} name="injury_description" label="What happened" />
        <EditTextField control={control} name="first_care" label="Where the driver was treated" />
      </Row>
      <EditSwitchField control={control} name="hospitalized" label="Stayed in hospital" />
      <Row>
        <EditSelectField
          control={control}
          name="employment"
          label="Employee or owner-operator"
          options={EMPLOYMENT_OPTIONS}
        />
        <EditSelectField
          control={control}
          name="coverage"
          label="Who covers the driver"
          options={COVERAGE_OPTIONS}
        />
      </Row>
    </FieldGroup>
  );
}

/**
 * The claimant: a contact, or a name, company and phone or email typed in
 * (`claimant`). The other parties are added on the claim page.
 */
export function ClaimantSection({ control }: FormControlProp) {
  const contactUuid = useWatch({ control, name: "claimant_contact_uuid" });
  return (
    <FieldGroup title="Claimant">
      <EditEntityField
        control={control}
        name="claimant_contact_uuid"
        label="Contact"
        entityType="contact_person"
      />
      {contactUuid ? null : (
        <>
          <Row>
            <EditTextField control={control} name="claimant_name" label="Name" />
            <EditTextField control={control} name="claimant_organization" label="Company" />
          </Row>
          <EditTextField control={control} name="claimant_phone_or_email" label="Phone or email" />
        </>
      )}
    </FieldGroup>
  );
}

/** The one amount: what was claimed, or on a recovery claim what we're recovering. */
export function FinancialsSection({ control }: FormControlProp) {
  const isRecovery = useWatch({ control, name: "direction" }) === "recovery";
  return (
    <FieldGroup title="Financials">
      <Row>
        {isRecovery ? (
          <EditTextField
            control={control}
            name="amount_recovering"
            label="Amount to recover"
            inputMode="decimal"
          />
        ) : (
          <EditTextField
            control={control}
            name="amount_claimed"
            label="Amount claimed"
            inputMode="decimal"
          />
        )}
        <span />
      </Row>
    </FieldGroup>
  );
}
