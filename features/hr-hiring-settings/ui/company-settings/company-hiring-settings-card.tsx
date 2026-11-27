"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { Controller, useForm, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { CompanyHiringSettings } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  companyHiringSettingsFormSchema,
  type CompanyHiringSettingsFormValues,
} from "@/shared/schemas";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Switch } from "@/shared/ui/components/switch";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsSaveBar,
  SettingsNumberInput,
  SettingsSection,
} from "@/shared/ui/settings-page";

import {
  useCompanyHiringSettingsQuery,
  useSaveCompanyHiringSettingsMutation,
} from "../../hooks/use-company-hiring-settings";
import {
  COMPANY_HIRING_SETTINGS_FIELDS,
  companyHiringSettingsChanges,
  companyHiringSettingsFormPath,
  companyHiringSettingsToForm,
  resurfaceDaysGroups,
  type CompanyHiringSettingsField,
  type ResurfaceDaysRow as ResurfaceRowModel,
} from "../../lib/company-hiring-settings";
import { readSettingsSaveFailure } from "../../lib/server-errors";

type Values = CompanyHiringSettingsFormValues;

/** Labels and lines — the backend's field descriptions, in the card's words. */
const ROWS: Record<CompanyHiringSettingsField, { label: string; description: string }> = {
  quiet_days: {
    label: "Archive after no response",
    description:
      "A case is archived as No response after this many days with no activity from the driver. Your own messages don't count.",
  },
  archive_warning_days: {
    label: "Warn before archiving",
    description:
      "The card shows “Archives in N days” this long before, and one last message goes out then.",
  },
  hired_visible_days: {
    label: "Hired cards on the board",
    description: "Hired cards stay in the board's Hired column this long.",
  },
  check_valid_days: {
    label: "Checks count for",
    description:
      "A done Clearinghouse query, drug test, PSP or background check counts for the hire this long.",
  },
  application_valid_days: {
    label: "Application counts for",
    description: "The signed application counts for the hire this long.",
  },
};

function DaysRow({
  name,
  control,
}: {
  name: CompanyHiringSettingsField;
  control: Control<Values>;
}) {
  const id = useId();
  const row = ROWS[name];
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SettingRow
          label={row.label}
          description={row.description}
          htmlFor={id}
          error={fieldState.error?.message}
          control={
            <SettingsNumberInput
              id={id}
              ref={field.ref}
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              suffix="days"
              invalid={Boolean(fieldState.error)}
            />
          }
        />
      )}
    />
  );
}

/** A reason with no days yet gets a year when "Never" is turned off. */
const DEFAULT_RESURFACE_DAYS = 365;

/**
 * One archive reason's resurface delay (`resurface_days.<reason>`): a days box
 * (7–3650), or "Never" with the switch off. Turning it back on restores the
 * last number. A Clearinghouse / drug-test reason's days lead to a check-in.
 */
function ResurfaceDaysRow({ row, control }: { row: ResurfaceRowModel; control: Control<Values> }) {
  const switchId = useId();
  const lastDays = useRef<number | null>(null);
  return (
    <Controller
      control={control}
      name={`resurface_days.${row.reason}`}
      render={({ field, fieldState }) => {
        const on = field.value !== null;
        if (on && Number.isFinite(field.value)) lastDays.current = field.value;
        return (
          <SettingRow
            label={row.label}
            description={
              row.checkIn
                ? "Days until a check-in: did they finish return-to-duty? Re-engaging needs a new full Clearinghouse query."
                : undefined
            }
            htmlFor={switchId}
            error={fieldState.error?.message}
            control={
              <div className="flex shrink-0 items-center gap-3 text-sm text-label-secondary">
                {on ? (
                  <SettingsNumberInput
                    ref={field.ref}
                    value={field.value ?? Number.NaN}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    suffix="days"
                    invalid={Boolean(fieldState.error)}
                    aria-label={`${row.label}: days until eligible again`}
                  />
                ) : (
                  <span className="text-label-tertiary">Never</span>
                )}
                <Switch
                  id={switchId}
                  checked={on}
                  aria-label={`${row.label} comes back as Eligible again`}
                  onCheckedChange={(next) =>
                    field.onChange(next ? (lastDays.current ?? DEFAULT_RESURFACE_DAYS) : null)
                  }
                />
              </div>
            }
          />
        );
      }}
    />
  );
}

function CompanyHiringSettingsForm({ settings }: { settings: CompanyHiringSettings }) {
  const formId = useId();
  const canEdit = useCan(PERMISSIONS.HIRING_SETTINGS_UPDATE);
  // The Clearinghouse / drug-test rows are confidential (the backend's drug-and-alcohol permission).
  const canReadDrugTests = useCan(PERMISSIONS.DRUG_TEST_READ);
  const resurfaceGroups = useMemo(
    () => resurfaceDaysGroups(Object.keys(settings.resurface_days ?? {}), canReadDrugTests),
    [settings.resurface_days, canReadDrugTests],
  );
  const save = useSaveCompanyHiringSettingsMutation();
  const form = useForm<Values>({
    resolver: zodResolver(companyHiringSettingsFormSchema),
    defaultValues: companyHiringSettingsToForm(settings),
    mode: "onTouched",
  });
  const { isDirty } = form.formState;

  // A refetch (a teammate's save) re-seeds a clean form only.
  const loaded = useRef(settings);
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(companyHiringSettingsToForm(settings));
  }, [settings, isDirty, form]);

  const isSaving = save.isPending;

  const onSubmit = form.handleSubmit(
    async (values) => {
      const body = companyHiringSettingsChanges(
        companyHiringSettingsToForm(loaded.current),
        values,
      );
      if (Object.keys(body).length === 0) {
        form.reset(values);
        return;
      }
      try {
        const read = await save.mutateAsync(body);
        loaded.current = read;
        form.reset(companyHiringSettingsToForm(read));
        showSuccessToast("Hiring rules saved.");
      } catch (error) {
        const failure = readSettingsSaveFailure(error);
        if (failure?.kind === "validation") {
          let focused = false;
          for (const problem of failure.errors) {
            const path = companyHiringSettingsFormPath(problem.field, form.getValues());
            if (!path) continue;
            form.setError(
              path,
              { type: "server", message: problem.message },
              { shouldFocus: !focused },
            );
            focused = true;
          }
          showApiErrorToast(error, failure.message);
          return;
        }
        showApiErrorToast(error, "Could not save the hiring rules.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  return (
    <>
      <SettingsFormLock locked={!canEdit || isSaving}>
        <form id={formId} onSubmit={(event) => void onSubmit(event)} noValidate>
          <FormFieldset>
            <SettingsSection
              id="hiring-company-rules"
              title="Cases and checks"
              description="When cases archive and come back, and how long checks and the application count."
            >
              {COMPANY_HIRING_SETTINGS_FIELDS.map((name) => (
                <DaysRow key={name} name={name} control={form.control} />
              ))}
              {resurfaceGroups.length > 0 ? (
                <div className="flex flex-col gap-0.5 px-3 pt-4 pb-1">
                  <h3 className="text-sm leading-5 font-semibold text-label">Eligible again</h3>
                  <p className="text-xs leading-[18px] text-label-secondary">
                    How long after an archive the person comes back at the top of the Lead column,
                    per reason. Duplicate and Do not rehire never come back.
                  </p>
                </div>
              ) : null}
              {resurfaceGroups.map((group) => (
                <div key={group.key} className="flex flex-col">
                  <p className="px-3 pt-2 text-xs leading-[18px] font-medium text-label-tertiary">
                    {group.label}
                  </p>
                  {group.rows.map((row) => (
                    <ResurfaceDaysRow key={row.reason} row={row} control={form.control} />
                  ))}
                </div>
              ))}
            </SettingsSection>
          </FormFieldset>
        </form>
      </SettingsFormLock>
      {/* The page's sticky Discard / Save band, like Hiring pipeline's: this card is the page's only form. */}
      {canEdit ? (
        <SettingsSaveBar
          formId={formId}
          isDirty={isDirty}
          isSaving={isSaving}
          onDiscard={() => form.reset()}
        />
      ) : null}
    </>
  );
}

/**
 * The company's hiring rules (`GET/PUT /hr/hiring/settings/company`) on the
 * Hiring pipeline page: when an inactive case archives itself and how early it
 * warns, how long hired cards stay on the board, how long a check and the
 * application count for the hire, and when an archived person comes back as
 * "Eligible again", per archive reason (`resurface_days`). One card with its own Save, outside the
 * position type switch — it holds for every position type. Save sends only the
 * fields that changed; a 422 lands on its field.
 */
export function CompanyHiringSettingsCard() {
  const query = useCompanyHiringSettingsQuery();
  if (query.isPending) return <Skeleton className="h-48 rounded-2xl" />;
  if (query.isError || !query.data) {
    return (
      <CompactErrorFallback
        message="Couldn't load the hiring rules."
        onRetry={() => void query.refetch()}
      />
    );
  }
  return <CompanyHiringSettingsForm settings={query.data} />;
}
