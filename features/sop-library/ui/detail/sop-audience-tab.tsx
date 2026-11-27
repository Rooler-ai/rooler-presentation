"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useMemo, useState } from "react";
import { Controller, useForm, useWatch, type Control } from "react-hook-form";

import { DepartmentMultiSelector } from "@/entities/department";
import { useCompanyRolesQuery } from "@/entities/role";
import { useUpdateSopMutation, type SopDetail } from "@/entities/sop";
import { CONTRACT_TYPE_VALUES } from "@/shared/schemas/driver-contract-form.schema";
import { EntitySelect, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import { IconInfoCircle } from "@/shared/ui/icons";
import {
  SettingRow,
  SettingsNumberInput,
  SettingsSaveBar,
  SettingsSection,
  SettingsSectionNotice,
} from "@/shared/ui/settings-page";

import { sopWriteErrorTarget } from "../../lib/sop-write-error";
import {
  SOP_ACK_DUE_DAYS_MAX,
  SOP_ACK_DUE_DAYS_MIN,
  SOP_ACK_MODE_LABELS,
  SOP_ACK_MODE_OPTIONS,
  SOP_REACK_MODE_OPTIONS,
  contractTypeLabel,
  isSopAudienceEmpty,
  readSopAudience,
  sopAudienceFormDefaults,
  sopAudienceFormSchema,
  sopAudienceFormToBody,
  sopAudienceHasDriverRule,
  toSopAckMode,
  toSopReackMode,
  type SopAudienceFormValues,
  type SopAudienceRef,
  type SopAudienceView,
} from "../../model/sop-audience";

const FORM_ID = "sop-audience-form";

const CONTRACT_TYPE_OPTIONS: Option[] = CONTRACT_TYPE_VALUES.map((value) => ({
  value,
  label: contractTypeLabel(value),
}));

const EMPTY_AUDIENCE_NOTE =
  "No audience yet: every staff member can read it, and nobody is asked to acknowledge it.";

/** Uuids ↔ `Option`s for `MultipleSelector`; an unknown uuid shows "…" until its label loads. */
function useSelectedOptions(value: string[], options: Option[]) {
  return useMemo(
    () =>
      value.map(
        (uuid) => options.find((option) => option.value === uuid) ?? { value: uuid, label: "…" },
      ),
    [value, options],
  );
}

function RolesMultiSelect({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (uuids: string[]) => void;
  disabled?: boolean;
}) {
  const { all } = useCompanyRolesQuery();
  const options: Option[] = useMemo(
    () => all.map((role) => ({ value: role.uuid, label: role.name })),
    [all],
  );
  const selected = useSelectedOptions(value, options);
  return (
    <MultipleSelector
      value={selected}
      defaultOptions={options}
      onChange={(picked) => onChange(picked.map((option) => option.value))}
      placeholder="Pick roles…"
      disabled={disabled}
      hidePlaceholderWhenSelected
    />
  );
}

function ContractTypesMultiSelect({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (types: SopAudienceFormValues["contract_types"]) => void;
  disabled?: boolean;
}) {
  const selected = useSelectedOptions(value, CONTRACT_TYPE_OPTIONS);
  return (
    <MultipleSelector
      value={selected}
      defaultOptions={CONTRACT_TYPE_OPTIONS}
      onChange={(picked) =>
        onChange(
          CONTRACT_TYPE_VALUES.filter((type) => picked.some((option) => option.value === type)),
        )
      }
      placeholder="Every contract type"
      disabled={disabled}
      hidePlaceholderWhenSelected
    />
  );
}

/** One audience list as a row: the uuids the form holds, picked with `picker`. */
function ListRow({
  control,
  name,
  label,
  description,
  disabled,
  picker,
}: {
  control: Control<SopAudienceFormValues>;
  name: "company_uuids" | "department_uuids" | "role_uuids" | "user_uuids" | "driver_uuids";
  label: string;
  description?: string;
  disabled: boolean;
  picker: (props: {
    value: string[];
    onChange: (uuids: string[]) => void;
    disabled: boolean;
  }) => React.ReactNode;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SettingRow label={label} description={description} error={fieldState.error?.message}>
          {picker({
            value: field.value,
            onChange: (next) => field.onChange(next),
            disabled,
          })}
        </SettingRow>
      )}
    />
  );
}

function SopAudienceForm({ sop }: { sop: SopDetail }) {
  const update = useUpdateSopMutation();
  const pending = update.isPending;
  const [formError, setFormError] = useState<string | null>(null);
  const switchId = useId();
  const dueDaysId = useId();

  const form = useForm<SopAudienceFormValues>({
    resolver: zodResolver(sopAudienceFormSchema),
    defaultValues: sopAudienceFormDefaults(sop),
  });
  const values = useWatch({ control: form.control });
  const ackMode = toSopAckMode(values.ack_mode);
  const noDriverRule =
    !values.drivers_all &&
    (values.company_uuids?.length ?? 0) === 0 &&
    (values.contract_types?.length ?? 0) === 0;
  const empty =
    noDriverRule &&
    (values.department_uuids?.length ?? 0) === 0 &&
    (values.role_uuids?.length ?? 0) === 0 &&
    (values.user_uuids?.length ?? 0) === 0 &&
    (values.driver_uuids?.length ?? 0) === 0;

  const onSubmit = form.handleSubmit((submitted) => {
    setFormError(null);
    update.mutate(
      { sopUuid: sop.uuid, body: sopAudienceFormToBody(submitted) },
      {
        onSuccess: (saved) => {
          form.reset(sopAudienceFormDefaults(saved));
          showSuccessToast("Audience saved.");
        },
        onError: (error) => {
          const target = sopWriteErrorTarget(error, { hasDepartmentField: false });
          if (target.kind === "toast") {
            showApiErrorToast(error, "Couldn't save the audience.");
          } else {
            // 422 (a company the department doesn't serve, an unknown contract type), 403 — as sent.
            setFormError(target.message);
          }
        },
      },
    );
  });

  return (
    <Form {...form}>
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-20"
      >
        {empty ? (
          <SettingsSectionNotice icon={<IconInfoCircle aria-hidden />}>
            {EMPTY_AUDIENCE_NOTE}
          </SettingsSectionNotice>
        ) : null}

        <SettingsSection
          title="Drivers"
          description={
            noDriverRule
              ? "No drivers by rule. Turn on “All drivers”, or pick companies or contract types."
              : "Drivers with an active contract that match these rules."
          }
        >
          <Controller
            control={form.control}
            name="drivers_all"
            render={({ field }) => (
              <SettingRow
                label="All drivers"
                description="Every driver of the companies below."
                htmlFor={switchId}
                control={
                  <Switch
                    id={switchId}
                    ref={field.ref}
                    size="lg"
                    checked={field.value}
                    disabled={pending}
                    onCheckedChange={(next) => field.onChange(Boolean(next))}
                    onBlur={field.onBlur}
                  />
                }
              />
            )}
          />
          <ListRow
            control={form.control}
            name="company_uuids"
            label="Companies"
            description={`None picked = every company ${sop.department.name} serves.`}
            disabled={pending}
            picker={(props) => (
              <EntitySelect
                entityType="company"
                multiple
                placeholder="Pick companies…"
                {...props}
              />
            )}
          />
          <Controller
            control={form.control}
            name="contract_types"
            render={({ field }) => (
              <SettingRow label="Contract types" description="None picked = every contract type.">
                <ContractTypesMultiSelect
                  value={field.value}
                  onChange={field.onChange}
                  disabled={pending}
                />
              </SettingRow>
            )}
          />
        </SettingsSection>

        <SettingsSection
          title="Staff"
          description="Members of these departments and everyone holding these roles."
        >
          <ListRow
            control={form.control}
            name="department_uuids"
            label="Departments"
            disabled={pending}
            picker={(props) => (
              <DepartmentMultiSelector placeholder="Pick departments…" {...props} />
            )}
          />
          <ListRow
            control={form.control}
            name="role_uuids"
            label="Roles"
            disabled={pending}
            picker={(props) => <RolesMultiSelect {...props} />}
          />
        </SettingsSection>

        <SettingsSection title="People" description="Staff members and drivers named one by one.">
          <ListRow
            control={form.control}
            name="user_uuids"
            label="Staff members"
            disabled={pending}
            picker={(props) => (
              <EntitySelect entityType="user" multiple placeholder="Pick people…" {...props} />
            )}
          />
          <ListRow
            control={form.control}
            name="driver_uuids"
            label="Drivers"
            disabled={pending}
            picker={(props) => (
              <EntitySelect entityType="driver" multiple placeholder="Pick drivers…" {...props} />
            )}
          />
        </SettingsSection>

        <SettingsSection
          title="Acknowledgments"
          description="Who it applies to confirms they read it."
        >
          <Controller
            control={form.control}
            name="ack_mode"
            render={({ field }) => (
              <SettingRow label="Ask to acknowledge">
                <Select
                  value={field.value}
                  onValueChange={(next) => field.onChange(toSopAckMode(next))}
                  disabled={pending}
                >
                  <SelectTrigger aria-label="Ask to acknowledge" className="w-full sm:max-w-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SOP_ACK_MODE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </SettingRow>
            )}
          />
          <Controller
            control={form.control}
            name="reack_on_value_change"
            render={({ field }) => (
              <SettingRow
                label="When an amount changes"
                description="An amount shown as a live value changed for the driver's company."
              >
                <Select
                  value={field.value}
                  onValueChange={(next) => field.onChange(toSopReackMode(next))}
                  disabled={pending || ackMode === "none"}
                >
                  <SelectTrigger aria-label="When an amount changes" className="w-full sm:max-w-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SOP_REACK_MODE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </SettingRow>
            )}
          />
          <Controller
            control={form.control}
            name="ack_due_days"
            render={({ field, fieldState }) => (
              <SettingRow
                label="Days to acknowledge"
                description={`From the day a person owes it, ${SOP_ACK_DUE_DAYS_MIN}–${SOP_ACK_DUE_DAYS_MAX}.`}
                htmlFor={dueDaysId}
                error={fieldState.error?.message}
                control={
                  <SettingsNumberInput
                    id={dueDaysId}
                    ref={field.ref}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    suffix="days"
                    disabled={pending || ackMode === "none"}
                    invalid={Boolean(fieldState.error)}
                    aria-label="Days to acknowledge"
                  />
                }
              />
            )}
          />
        </SettingsSection>

        {formError ? (
          <p role="alert" className="px-1 text-sm text-accent-red">
            {formError}
          </p>
        ) : null}
      </form>
      <SettingsSaveBar
        floating
        formId={FORM_ID}
        isDirty={form.formState.isDirty}
        isSaving={pending}
        onDiscard={() => {
          setFormError(null);
          form.reset();
        }}
      />
    </Form>
  );
}

const names = (rows: SopAudienceRef[]) => rows.map((row) => row.name).join(", ");

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <SettingRow
      label={label}
      control={<span className="text-right text-sm text-label-secondary">{value || "—"}</span>}
    />
  );
}

/** What a reader who doesn't edit the SOP sees: the audience and the acknowledgment rule, as text. */
function SopAudienceSummary({ sop, view }: { sop: SopDetail; view: SopAudienceView }) {
  const drivers = sopAudienceHasDriverRule(view)
    ? [
        view.drivers.companies.length > 0
          ? names(view.drivers.companies)
          : `Every company ${sop.department.name} serves`,
        view.drivers.contractTypes.length > 0
          ? view.drivers.contractTypes.map(contractTypeLabel).join(", ")
          : "every contract type",
      ].join(" · ")
    : "No drivers by rule";
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      {isSopAudienceEmpty(view) ? (
        <SettingsSectionNotice icon={<IconInfoCircle aria-hidden />}>
          {EMPTY_AUDIENCE_NOTE}
        </SettingsSectionNotice>
      ) : null}
      <SettingsSection title="Who it applies to">
        <SummaryRow label="Drivers" value={drivers} />
        <SummaryRow label="Departments" value={names(view.staff.departments)} />
        <SummaryRow label="Roles" value={names(view.staff.roles)} />
        <SummaryRow label="Staff members" value={names(view.people)} />
        <SummaryRow label="Drivers by name" value={names(view.driversNamed)} />
        <SummaryRow
          label="Acknowledgment"
          value={SOP_ACK_MODE_LABELS[toSopAckMode(sop.ack_mode)]}
        />
      </SettingsSection>
    </div>
  );
}

/**
 * The Audience tab: who the SOP applies to (drivers by rule, staff by
 * department and role, people by name) and how it asks for acknowledgments
 * (`ack_mode`, `ack_due_days`, and from phase 4 `reack_on_value_change`:
 * whether drivers owe it again when a live value changes). Editors change it as a whole — Save is one
 * `PATCH /core/sops/{uuid}`, the backend's 422 sentence under the form;
 * everyone else reads it. A retired SOP can no longer be edited.
 */
export function SopAudienceTab({ sop }: { sop: SopDetail }) {
  if (sop.can_edit && sop.status !== "retired") return <SopAudienceForm sop={sop} />;
  return <SopAudienceSummary sop={sop} view={readSopAudience(sop.audience)} />;
}
