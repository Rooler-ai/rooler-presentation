"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect, useId, useMemo, useRef, type ReactNode } from "react";
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type FieldPath,
  type Resolver,
  type UseFormReturn,
} from "react-hook-form";

import { SAFETY_BASIC_META } from "@/entities/safety";
import type { RuleSetPage, RuleSetRead, RuleSetSave } from "@/shared/api/generated/models";
import { getCompanySelectionError } from "@/shared/lib";
import { formatDate } from "@/shared/lib/format";
import { DateField, showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconAlertTriangle, IconPlus, IconTrash01 } from "@/shared/ui/icons";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsNumberInput,
  SettingsPillInput,
  SettingsSaveBar,
  SettingsSection,
  SettingsSectionNotice,
  decimalOnly,
} from "@/shared/ui/settings-page";

import { useSaveInspectionPayRules } from "../hooks/use-inspection-pay-rules";
import {
  ALL_CONTRACT_TYPES,
  CLEAN_BONUS_ROWS,
  CLEAN_DEFINITION_LABELS,
  CONTRACT_SCOPE_LABELS,
  CONTRACT_SCOPE_VALUES,
  INSPECTION_LEVEL_LABELS,
  INSPECTION_LEVEL_VALUES,
  MULTIPLIER_BASICS,
  POINTS_BASIS_LABELS,
  TEAM_BONUS_LABELS,
  buildRuleSetFormSchema,
  draftToFormValues,
  formValuesToSave,
  formValuesToSaveWithPaths,
  formatStartDay,
  hasAnyLeaseBonusAmount,
  isContractScope,
  isLeaseContractType,
  latestVersion,
  readRuleSetSaveError,
  ruleSetReadToFormValues,
  seedFormValues,
  withLeaseBonusPrefill,
  type RuleSetFormValues,
  type StartFloor,
} from "../lib/rule-set";

/** Builds the preview's `rules` from the form: validates first (marking the fields), `null` when invalid. */
export type GetUnsavedRules = () => Promise<RuleSetSave | null>;

/**
 * Every `message` under a field-errors subtree (a table of cells, a list of
 * rows), de-duplicated — so a cell's error reads as words under its row, not
 * only as a red border.
 */
const collectErrorMessages = (node: unknown, out: string[] = []): string[] => {
  if (typeof node !== "object" || node === null) return out;
  const { message } = node as { message?: unknown };
  if (typeof message === "string" && message && !out.includes(message)) out.push(message);
  Object.entries(node).forEach(([key, child]) => {
    if (key === "ref" || key === "types" || key === "message") return;
    collectErrorMessages(child, out);
  });
  return out;
};

const errorListOf = (node: unknown): ReactNode => {
  const messages = collectErrorMessages(node);
  if (messages.length === 0) return null;
  return messages.map((message) => (
    <span key={message} className="block">
      {message}
    </span>
  ));
};

type ContractAmountField = "perPointRate" | "capPerInspection" | "lateReport";

/** One dollar box per contract scope ("All types" first) — rate per point, cap, late-report charge. */
function ContractAmountGrid({
  form,
  name,
  ariaLabel,
}: {
  form: UseFormReturn<RuleSetFormValues>;
  name: ContractAmountField;
  ariaLabel: string;
}) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-6 gap-y-2">
      {CONTRACT_SCOPE_VALUES.map((ct) => (
        <li key={ct} className="flex items-center justify-between gap-2">
          <span className="text-sm text-label">{CONTRACT_SCOPE_LABELS[ct]}</span>
          <Controller
            control={form.control}
            name={`${name}.${ct}`}
            render={({ field, fieldState }) => (
              <SettingsPillInput
                aria-label={`${ariaLabel} for ${CONTRACT_SCOPE_LABELS[ct]}`}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                sanitize={decimalOnly}
                prefix="$"
                invalid={Boolean(fieldState.error)}
              />
            )}
          />
        </li>
      ))}
    </ul>
  );
}

/**
 * The inspection pay rules editor (handoff safety 12 §1): one `RuleSetSave`
 * posted as a brand-new version — saving never edits an existing version, it
 * starts another one from `effective_from`. Seeded from the latest saved
 * version (`upcoming ?? active`), or from the draft before the first version
 * exists. Read-only without `pay_rule:manage`. `footer` renders between the
 * form and the sticky Save bar (the bar must stay the page column's last child)
 * and is handed the unsaved form, for the preview.
 */
export function RuleSetForm({
  page,
  canEdit,
  footer,
}: {
  page: RuleSetPage;
  canEdit: boolean;
  footer?: (getUnsavedRules: GetUnsavedRules) => ReactNode;
}) {
  const formId = useId();
  const save = useSaveInspectionPayRules();
  const isFirstVersion = !page.active && !page.upcoming;
  const latest = latestVersion(page);
  const floorStart = latest?.effective_from ?? null;
  const floorVersion = latest?.version ?? null;
  const startFloor = useMemo<StartFloor | null>(
    () =>
      floorStart && floorVersion !== null
        ? { effectiveFrom: floorStart, version: floorVersion }
        : null,
    [floorStart, floorVersion],
  );
  const draftCleanBonus = useMemo(
    () => (page.draft ? draftToFormValues(page.draft).cleanBonus : null),
    [page.draft],
  );

  const seed = (): RuleSetFormValues => seedFormValues(page);

  const schema = useMemo(() => buildRuleSetFormSchema(startFloor), [startFloor]);
  const form = useForm<RuleSetFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<RuleSetFormValues>,
    defaultValues: seed(),
    mode: "onTouched",
  });
  const { isDirty, errors } = form.formState;
  const codeOverrides = useFieldArray({ control: form.control, name: "codeOverrides" });

  // A background refetch that changes the latest version re-seeds a clean form only.
  const loadedLatestUuid = useRef(latest?.uuid ?? null);
  useEffect(() => {
    if (latest?.uuid === loadedLatestUuid.current || isDirty) return;
    loadedLatestUuid.current = latest?.uuid ?? null;
    form.reset(seed());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest?.uuid, isDirty]);

  const separateLeaseBonus = useWatch({ control: form.control, name: "separateLeaseBonus" });
  const levelsWithBonus = useWatch({ control: form.control, name: "levelsWithBonus" });
  const locked = !canEdit || save.isPending;
  const serverError = errors.root?.server?.message;

  const onSubmit = form.handleSubmit(
    async (values) => {
      const { body, rulePaths } = formValuesToSaveWithPaths(values);
      try {
        const saved: RuleSetRead = await save.mutateAsync(body);
        loadedLatestUuid.current = saved.uuid;
        form.reset(ruleSetReadToFormValues(saved));
        showSuccessToast(`Version ${saved.version} saved.`);
      } catch (error) {
        // A company-selection 422 gets its own toast ("Choose company"); any other 422 is form state, no toast.
        const saveError = getCompanySelectionError(error)
          ? null
          : readRuleSetSaveError(error, rulePaths);
        if (saveError) {
          saveError.fields.forEach(({ path, message }) =>
            form.setError(path as FieldPath<RuleSetFormValues>, { type: "server", message }),
          );
          if (saveError.root)
            form.setError("root.server", { type: "server", message: saveError.root });
          return;
        }
        showApiErrorToast(error, "Couldn't save the inspection pay rules.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  const getUnsavedRules = useCallback<GetUnsavedRules>(async () => {
    const valid = await form.trigger();
    return valid ? formValuesToSave(form.getValues()) : null;
  }, [form]);

  return (
    <SettingsFormLock locked={locked}>
      <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
        {serverError ? (
          <p role="alert" className="text-sm text-accent-red">
            {serverError}
          </p>
        ) : null}

        <SettingsSection
          id="inspection-pay-rules-version"
          title={isFirstVersion ? "First version" : "New version"}
          description="Saving starts a new version from this date; the version it replaces stays as read-only history."
          notice={
            page.fmcsa_weights_changed && page.fmcsa_weights_changed > 0 ? (
              <SettingsSectionNotice icon={<IconAlertTriangle className="text-accent-orange" />}>
                FMCSA changed how it weighs {page.fmcsa_weights_changed.toLocaleString()} violation
                code
                {page.fmcsa_weights_changed === 1 ? "" : "s"}. Your rules still use the weights from{" "}
                {page.active?.weights_built_at
                  ? formatDate(page.active.weights_built_at)
                  : "the active version"}
                .{" "}
                <Controller
                  control={form.control}
                  name="takeCurrentFmcsaWeights"
                  render={({ field }) => (
                    <Button
                      type="button"
                      variant="outline"
                      className="ml-2 h-7 px-2.5 text-xs"
                      disabled={locked || field.value}
                      onClick={() => field.onChange(true)}
                    >
                      {field.value
                        ? "Will use FMCSA's new weights"
                        : "Use FMCSA's new weights from the next version?"}
                    </Button>
                  )}
                />
              </SettingsSectionNotice>
            ) : null
          }
        >
          <FormFieldset>
            <SettingRow
              label="Starts on"
              htmlFor={`${formId}-effective-from`}
              description={
                startFloor
                  ? `On or after ${formatStartDay(startFloor.effectiveFrom)}, when version ${startFloor.version} starts.`
                  : "Inspections before this date never get a pay decision."
              }
              error={errors.effectiveFrom?.message}
            >
              <Controller
                control={form.control}
                name="effectiveFrom"
                render={({ field }) => (
                  <DateField
                    id={`${formId}-effective-from`}
                    value={field.value}
                    onChange={field.onChange}
                    min={startFloor?.effectiveFrom}
                    disabled={locked}
                  />
                )}
              />
            </SettingRow>
            <SettingRow
              label="Note"
              description="Why this version — shown in the history."
              htmlFor={`${formId}-note`}
              error={errors.note?.message}
            >
              <Textarea
                id={`${formId}-note`}
                rows={2}
                disabled={locked}
                {...form.register("note")}
              />
            </SettingRow>
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="inspection-pay-rules-clean-bonus"
          title="Clean bonus"
          description="Paid when the inspection comes back clean."
        >
          <FormFieldset>
            <SettingRow
              label="Clean means"
              htmlFor={`${formId}-clean-definition`}
              description="A violation removed through DataQs or court never counts."
            >
              <Controller
                control={form.control}
                name="cleanDefinition"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={locked}>
                    <SelectTrigger id={`${formId}-clean-definition`} className="h-8 w-64">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(CLEAN_DEFINITION_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </SettingRow>
            <SettingRow label="Levels that get a bonus" error={errors.levelsWithBonus?.message}>
              <Controller
                control={form.control}
                name="levelsWithBonus"
                render={({ field }) => (
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-x-4 gap-y-2">
                    {INSPECTION_LEVEL_VALUES.map((level) => {
                      const id = `${formId}-level-${level}`;
                      const checked = field.value.includes(level);
                      return (
                        <li key={level} className="flex items-center gap-2">
                          <Checkbox
                            id={id}
                            checked={checked}
                            disabled={locked}
                            onCheckedChange={(next) =>
                              field.onChange(
                                next === true
                                  ? [...field.value, level]
                                  : field.value.filter((value) => value !== level),
                              )
                            }
                          />
                          <label htmlFor={id} className="text-sm text-label">
                            {INSPECTION_LEVEL_LABELS[level]}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              />
            </SettingRow>
            <SettingRow
              label="Lease and owner-operator bonus"
              description="Off: those drivers get the company-driver bonus, and their rows below are read-only. On: their own rows."
              control={
                <Controller
                  control={form.control}
                  name="separateLeaseBonus"
                  render={({ field }) => (
                    <Switch
                      aria-label="Separate lease and owner-operator clean bonus"
                      checked={field.value}
                      disabled={locked}
                      onCheckedChange={(checked) => {
                        field.onChange(checked);
                        if (!checked) return;
                        const current = form.getValues("cleanBonus");
                        if (hasAnyLeaseBonusAmount(current)) return;
                        form.setValue(
                          "cleanBonus",
                          withLeaseBonusPrefill(
                            current,
                            form.getValues("levelsWithBonus"),
                            draftCleanBonus,
                          ),
                          { shouldDirty: true },
                        );
                      }}
                    />
                  )}
                />
              }
            />
            <SettingRow
              label="Clean bonus amounts"
              description="Per contract type and level. All types covers every type without its own row; empty = no bonus."
              error={errorListOf(errors.cleanBonus)}
            >
              {levelsWithBonus.length === 0 ? (
                <p className="text-xs text-label-tertiary">Choose at least one level above.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr>
                        <th className="w-40 pb-1 text-left text-xs font-normal text-label-tertiary">
                          Contract type
                        </th>
                        {levelsWithBonus.map((level) => (
                          <th
                            key={level}
                            className="px-2 pb-1 text-xs font-normal text-label-tertiary"
                          >
                            {INSPECTION_LEVEL_LABELS[level]}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {CLEAN_BONUS_ROWS.map((ct) => {
                        const readOnlyLease = isLeaseContractType(ct) && !separateLeaseBonus;
                        return (
                          <tr key={ct}>
                            <td
                              className={
                                readOnlyLease
                                  ? "py-1 pr-2 text-label-tertiary"
                                  : "py-1 pr-2 text-label"
                              }
                            >
                              {CONTRACT_SCOPE_LABELS[ct]}
                            </td>
                            {levelsWithBonus.map((level) => (
                              <td key={level} className="px-2 py-1">
                                <Controller
                                  control={form.control}
                                  name={`cleanBonus.${ct}.${level}`}
                                  render={({ field, fieldState }) => (
                                    <SettingsPillInput
                                      aria-label={`${CONTRACT_SCOPE_LABELS[ct]} bonus for ${INSPECTION_LEVEL_LABELS[level]}`}
                                      title={
                                        readOnlyLease
                                          ? "Turn on the lease and owner-operator bonus to edit this row."
                                          : undefined
                                      }
                                      value={field.value}
                                      onChange={field.onChange}
                                      onBlur={field.onBlur}
                                      sanitize={decimalOnly}
                                      prefix="$"
                                      disabled={readOnlyLease}
                                      invalid={Boolean(fieldState.error)}
                                    />
                                  )}
                                />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </SettingRow>
            <SettingRow
              label="Approve clean bonuses automatically"
              description="Only once FMCSA's record confirms the inspection clean."
              control={
                <Controller
                  control={form.control}
                  name="autoApproveBonus"
                  render={({ field }) => (
                    <Switch
                      checked={field.value}
                      disabled={locked}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
              }
            />
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="inspection-pay-rules-violation-charge"
          title="Violation charge"
          description="Points from the version's copy of FMCSA's severity weights, each BASIC capped at 30, times the rate and the BASIC's multiplier, then the cap per inspection."
        >
          <FormFieldset>
            <SettingRow label="Points basis" htmlFor={`${formId}-points-basis`}>
              <Controller
                control={form.control}
                name="pointsBasis"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={locked}>
                    <SelectTrigger id={`${formId}-points-basis`} className="h-8 w-64">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(POINTS_BASIS_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </SettingRow>
            <SettingRow
              label="Rate per point"
              description="Dollars per point. All types covers every type without its own rate; empty = no charge."
              error={errorListOf(errors.perPointRate)}
            >
              <ContractAmountGrid form={form} name="perPointRate" ariaLabel="Rate per point" />
            </SettingRow>
            <SettingRow
              label="Flat amounts by violation code"
              description={`A code or its start ("393.9" covers "393.9(a)"); the longest match wins over the rate per point, the type's own row first.`}
              error={errorListOf(errors.codeOverrides)}
            >
              <ul className="flex flex-col gap-2">
                {codeOverrides.fields.map((row, index) => (
                  <li key={row.id} className="flex flex-wrap items-center gap-2">
                    <Controller
                      control={form.control}
                      name={`codeOverrides.${index}.contractType`}
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={(value) =>
                            field.onChange(isContractScope(value) ? value : ALL_CONTRACT_TYPES)
                          }
                          disabled={locked}
                        >
                          <SelectTrigger
                            aria-label={`Contract type for code ${index + 1}`}
                            className="h-8 w-44"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CONTRACT_SCOPE_VALUES.map((value) => (
                              <SelectItem key={value} value={value}>
                                {CONTRACT_SCOPE_LABELS[value]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                    <Controller
                      control={form.control}
                      name={`codeOverrides.${index}.codePrefix`}
                      render={({ field, fieldState }) => (
                        <SettingsPillInput
                          aria-label={`Violation code ${index + 1}`}
                          placeholder="393.9"
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          inputClassName="w-28 text-left"
                          invalid={Boolean(fieldState.error)}
                        />
                      )}
                    />
                    <Controller
                      control={form.control}
                      name={`codeOverrides.${index}.amount`}
                      render={({ field, fieldState }) => (
                        <SettingsPillInput
                          aria-label={`Amount for code ${index + 1}`}
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          sanitize={decimalOnly}
                          prefix="$"
                          invalid={Boolean(fieldState.error)}
                        />
                      )}
                    />
                    {!locked ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label="Remove this code"
                        onClick={() => codeOverrides.remove(index)}
                      >
                        <IconTrash01 className="size-4" />
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
              {canEdit ? (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-2 h-8 w-fit gap-1.5 px-3"
                  disabled={locked}
                  onClick={() =>
                    codeOverrides.append({
                      contractType: ALL_CONTRACT_TYPES,
                      codePrefix: "",
                      amount: "",
                    })
                  }
                >
                  <IconPlus className="size-4" />
                  Add code
                </Button>
              ) : null}
            </SettingRow>
            <SettingRow
              label="Cap per inspection"
              description="The most one inspection can charge. All types covers every type without its own cap."
              error={errorListOf(errors.capPerInspection)}
            >
              <ContractAmountGrid
                form={form}
                name="capPerInspection"
                ariaLabel="Cap per inspection"
              />
            </SettingRow>
            <SettingRow
              label="BASIC multipliers"
              description="1 = full weight, 0.5 = half, 0 = nothing; empty = full weight."
              error={errorListOf(errors.basicMultiplier)}
            >
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-6 gap-y-2">
                {MULTIPLIER_BASICS.map((basic) => (
                  <li key={basic} className="flex items-center justify-between gap-2">
                    <span className="text-sm text-label">{SAFETY_BASIC_META[basic].shortName}</span>
                    <Controller
                      control={form.control}
                      name={`basicMultiplier.${basic}`}
                      render={({ field, fieldState }) => (
                        <SettingsPillInput
                          aria-label={`Multiplier for ${SAFETY_BASIC_META[basic].shortName}`}
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          sanitize={decimalOnly}
                          invalid={Boolean(fieldState.error)}
                        />
                      )}
                    />
                  </li>
                ))}
              </ul>
            </SettingRow>
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="inspection-pay-rules-late-report"
          title="Late report"
          description="Charged when the driver's report reaches Rooler after the inspection time plus the deadline, or the inspection came from FMCSA first."
        >
          <FormFieldset>
            <SettingRow
              label="Report deadline"
              htmlFor={`${formId}-deadline`}
              error={errors.reportDeadlineHours?.message}
            >
              <Controller
                control={form.control}
                name="reportDeadlineHours"
                render={({ field, fieldState }) => (
                  <SettingsNumberInput
                    id={`${formId}-deadline`}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    suffix="hours"
                    invalid={Boolean(fieldState.error)}
                    disabled={locked}
                  />
                )}
              />
            </SettingRow>
            <SettingRow
              label="Late-report charge"
              description="All types covers every type without its own charge; empty = no charge."
              error={errorListOf(errors.lateReport)}
            >
              <ContractAmountGrid form={form} name="lateReport" ariaLabel="Late-report charge" />
            </SettingRow>
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="inspection-pay-rules-team-trucks"
          title="Team trucks"
          description="Who the clean bonus goes to when two drivers share a truck."
        >
          <FormFieldset>
            <SettingRow label="Bonus goes to" htmlFor={`${formId}-team-bonus`}>
              <Controller
                control={form.control}
                name="teamBonus"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={locked}>
                    <SelectTrigger id={`${formId}-team-bonus`} className="h-8 w-64">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(TEAM_BONUS_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </SettingRow>
          </FormFieldset>
        </SettingsSection>
      </form>
      {footer?.(getUnsavedRules)}
      {canEdit ? (
        <SettingsSaveBar
          formId={formId}
          // The first version can be saved straight from the draft, untouched.
          isDirty={isDirty || isFirstVersion}
          isSaving={save.isPending}
          saveLabel={isFirstVersion ? "Save the first version" : "Save new version"}
          dirtyLabel={
            serverError ? (
              <span role="alert" className="text-accent-red">
                {serverError}
              </span>
            ) : undefined
          }
          onDiscard={() => {
            form.reset(seed());
            form.clearErrors();
          }}
        />
      ) : null}
    </SettingsFormLock>
  );
}
