"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch, type Resolver } from "react-hook-form";

import type { DisciplineLadderRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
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
import { IconArrowNarrowUp, IconChevronDown, IconPlus, IconTrash01 } from "@/shared/ui/icons";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsNumberInput,
  SettingsPillInput,
  SettingsSection,
  decimalOnly,
} from "@/shared/ui/settings-page";

import { useSaveDisciplineLadder } from "../hooks/use-discipline-ladders";
import {
  DEFAULT_CHARGE_AMOUNT,
  LADDER_CONTRACT_TYPES,
  LADDER_STEP_ACTIONS,
  LADDER_STEP_LABEL,
  LADDER_WINDOW_MAX_DAYS,
  LADDER_WINDOW_MIN_DAYS,
  countContractTypeAmounts,
  disciplineLadderFormSchema,
  emptyContractTypeAmounts,
  formValuesToLadderBody,
  ladderToFormValues,
  readLadderSaveError,
  type DisciplineLadderFormValues,
  type LadderStepAction,
} from "../model/discipline-ladder";

type Values = DisciplineLadderFormValues;

/**
 * One discipline ladder (handoff 10 "Warnings, then charges"): the On switch,
 * the counting window, which events count, the ordered steps (the last one
 * repeats) and the letter's wording. Its own Save sends only what changed; a
 * 422 shows the server's sentence. Read-only without `discipline_ladder:manage`.
 */
export function DisciplineLadderCard({
  ladder,
  canEdit,
}: {
  ladder: DisciplineLadderRead;
  canEdit: boolean;
}) {
  const formId = useId();
  const save = useSaveDisciplineLadder();
  const form = useForm<Values>({
    resolver: zodResolver(disciplineLadderFormSchema) as unknown as Resolver<Values>,
    defaultValues: ladderToFormValues(ladder),
    mode: "onTouched",
  });
  const { isDirty, errors } = form.formState;
  const steps = useFieldArray({ control: form.control, name: "steps" });

  const loaded = useRef(ladder);
  useEffect(() => {
    if (ladder === loaded.current || isDirty) return;
    loaded.current = ladder;
    form.reset(ladderToFormValues(ladder));
  }, [ladder, isDirty, form]);

  const active = useWatch({ control: form.control, name: "active" });
  const eventTypes = useWatch({ control: form.control, name: "eventTypes" });
  const locked = !canEdit || save.isPending;

  // Every safety event type (`event_type_options`); one another switched-on
  // ladder counts (`used_by`) is greyed out unless this ladder has it too.
  const eventTypeOptions = ladder.event_type_options ?? [];
  const typeOptions = [
    ...eventTypeOptions,
    ...ladder.match.event_types
      .filter((key) => !eventTypeOptions.some((option) => option.key === key))
      .map((key) => ({ key, label: key.replaceAll("_", " "), used_by: null })),
  ];
  // "Speeding from" while a checked type has a posted limit (speeding).
  const supportsMinOverMph = eventTypes.some(
    (key) => eventTypeOptions.find((option) => option.key === key)?.supports_min_over_mph,
  );

  const onSubmit = form.handleSubmit(
    async (values) => {
      const body = formValuesToLadderBody(
        supportsMinOverMph ? values : { ...values, minOverMph: null },
        loaded.current,
      );
      if (Object.keys(body).length === 0) {
        form.reset(values);
        return;
      }
      try {
        const saved = await save.mutateAsync({ behaviorKey: ladder.behavior_key, body });
        loaded.current = saved;
        form.reset(ladderToFormValues(saved));
        showSuccessToast(`${saved.label} saved.`);
      } catch (error) {
        const message = readLadderSaveError(error);
        if (message) {
          form.setError("root.server", { type: "server", message });
          return;
        }
        showApiErrorToast(error, "Couldn't save the ladder.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  return (
    <SettingsFormLock locked={locked}>
      <form id={formId} onSubmit={onSubmit} noValidate>
        <SettingsSection
          id={`discipline-${ladder.behavior_key}`}
          title={ladder.label}
          description={
            ladder.active && ladder.active_from
              ? `Counting since ${formatDate(ladder.active_from)}.`
              : "Off — events are not counted."
          }
          action={
            <Controller
              control={form.control}
              name="active"
              render={({ field }) => (
                <Switch
                  aria-label={`Count ${ladder.label.toLowerCase()} events`}
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={locked}
                />
              )}
            />
          }
        >
          <FormFieldset>
            {errors.root?.server?.message ? (
              <p role="alert" className="px-4 pt-3 text-sm text-accent-red">
                {errors.root.server.message}
              </p>
            ) : null}
            {active && !ladder.active ? (
              <p className="px-4 pt-3 text-sm text-label-secondary">
                Turning it on counts events from now on; no letters for old events.
              </p>
            ) : null}
            <SettingRow
              label="Count over"
              description={`Events within this many days count toward the next step (${LADDER_WINDOW_MIN_DAYS}–${LADDER_WINDOW_MAX_DAYS}).`}
              htmlFor={`${formId}-window`}
              error={errors.windowDays?.message}
              control={
                <Controller
                  control={form.control}
                  name="windowDays"
                  render={({ field, fieldState }) => (
                    <SettingsNumberInput
                      id={`${formId}-window`}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      suffix="days"
                      invalid={Boolean(fieldState.error)}
                      disabled={locked}
                    />
                  )}
                />
              }
            />
            <SettingRow
              label="Events that count"
              description="An event type counts on one active ladder only."
              error={errors.eventTypes?.message}
            >
              <Controller
                control={form.control}
                name="eventTypes"
                render={({ field }) => (
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-6 gap-y-2.5">
                    {typeOptions.map((option) => {
                      const id = `${formId}-type-${option.key}`;
                      const checked = field.value.includes(option.key);
                      const takenBy = !checked && option.used_by ? option.used_by : null;
                      return (
                        <li key={option.key} className="flex items-center gap-2.5">
                          <Checkbox
                            id={id}
                            checked={checked}
                            disabled={locked || takenBy !== null}
                            onCheckedChange={(checked) =>
                              field.onChange(
                                checked === true
                                  ? [...field.value, option.key]
                                  : field.value.filter((key) => key !== option.key),
                              )
                            }
                          />
                          <label
                            htmlFor={id}
                            className={cn(
                              "flex flex-col text-sm",
                              takenBy ? "text-label-tertiary" : "text-label",
                            )}
                          >
                            {option.label}
                            {takenBy ? <span className="text-xs">Counted by {takenBy}</span> : null}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              />
            </SettingRow>
            {supportsMinOverMph ? (
              <SettingRow
                label="Speeding from"
                description="Miles per hour over the limit; slower speeding is not counted."
                htmlFor={`${formId}-mph`}
                error={errors.minOverMph?.message}
                control={
                  <Controller
                    control={form.control}
                    name="minOverMph"
                    render={({ field, fieldState }) => (
                      <SettingsNumberInput
                        id={`${formId}-mph`}
                        value={field.value ?? 0}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        suffix="mph"
                        invalid={Boolean(fieldState.error)}
                        disabled={locked}
                      />
                    )}
                  />
                }
              />
            ) : null}
            <SettingRow
              label="Steps"
              description="Each counted event takes the next step. The last step repeats."
              error={errors.steps?.message ?? errors.steps?.root?.message}
            >
              <ol className="flex flex-col gap-2">
                {steps.fields.map((step, index) => (
                  <StepRow
                    key={step.id}
                    index={index}
                    count={steps.fields.length}
                    form={form}
                    locked={locked}
                    onMove={(delta) => steps.move(index, index + delta)}
                    onRemove={() => steps.remove(index)}
                  />
                ))}
              </ol>
              {canEdit ? (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-2 h-8 w-fit gap-1.5 px-3"
                  disabled={locked}
                  onClick={() =>
                    steps.append({
                      action: "charge",
                      amount: DEFAULT_CHARGE_AMOUNT,
                      amountByContractType: emptyContractTypeAmounts(),
                    })
                  }
                >
                  <IconPlus className="size-4" />
                  Add step
                </Button>
              ) : null}
              <p className="mt-2 text-xs text-label-tertiary">
                Charges are recorded only; no money moves until pay rules are set.
              </p>
            </SettingRow>
            <SettingRow
              label="Warning letter"
              htmlFor={`${formId}-template`}
              description={
                <>
                  Leave empty to use Rooler&apos;s wording. You can use:{" "}
                  {ladder.notice_names.map((name) => (
                    <code
                      key={name}
                      className="mr-1 inline-block rounded bg-surface-secondary px-1 py-0.5 text-xs text-label"
                    >
                      {`{${name}}`}
                    </code>
                  ))}
                </>
              }
            >
              <Textarea
                id={`${formId}-template`}
                rows={4}
                placeholder={ladder.default_notice_template}
                disabled={locked}
                {...form.register("noticeTemplate")}
              />
            </SettingRow>
            {canEdit ? (
              <div className="flex justify-end gap-2 px-4 py-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 px-3"
                  disabled={!isDirty || save.isPending}
                  onClick={() => form.reset(ladderToFormValues(loaded.current))}
                >
                  Discard
                </Button>
                <Button type="submit" className="h-8 px-3" disabled={!isDirty || save.isPending}>
                  {save.isPending ? "Saving…" : "Save"}
                </Button>
              </div>
            ) : null}
          </FormFieldset>
        </SettingsSection>
      </form>
    </SettingsFormLock>
  );
}

function StepRow({
  index,
  count,
  form,
  locked,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  form: ReturnType<typeof useForm<Values>>;
  locked: boolean;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}) {
  const action = useWatch({ control: form.control, name: `steps.${index}.action` });
  const amountError = form.formState.errors.steps?.[index]?.amount?.message;

  return (
    <li className="flex flex-wrap items-center gap-2">
      <span className="w-5 text-sm text-label-tertiary tabular-nums">{index + 1}.</span>
      <Controller
        control={form.control}
        name={`steps.${index}.action`}
        render={({ field }) => (
          <Select
            value={field.value}
            onValueChange={(next) => {
              field.onChange(next as LadderStepAction);
              if (next === "charge" && !form.getValues(`steps.${index}.amount`)) {
                form.setValue(`steps.${index}.amount`, DEFAULT_CHARGE_AMOUNT, {
                  shouldDirty: true,
                });
              }
            }}
            disabled={locked}
          >
            <SelectTrigger className="h-8 w-32" aria-label={`Step ${index + 1}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LADDER_STEP_ACTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {LADDER_STEP_LABEL[option]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {action === "charge" ? (
        <Controller
          control={form.control}
          name={`steps.${index}.amount`}
          render={({ field, fieldState }) => (
            <SettingsPillInput
              aria-label={`Step ${index + 1} amount`}
              value={field.value}
              onChange={field.onChange}
              sanitize={decimalOnly}
              prefix="$"
              invalid={Boolean(fieldState.error)}
            />
          )}
        />
      ) : null}
      {index === count - 1 ? <span className="text-xs text-label-tertiary">repeats</span> : null}
      {!locked ? (
        <span className="ml-auto flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Move up"
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <IconArrowNarrowUp className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Move down"
            disabled={index === count - 1}
            onClick={() => onMove(1)}
          >
            <IconArrowNarrowUp className="size-4 rotate-180" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Remove step"
            disabled={count === 1}
            onClick={onRemove}
          >
            <IconTrash01 className="size-4" />
          </Button>
        </span>
      ) : null}
      {amountError ? <p className="w-full pl-7 text-xs text-accent-red">{amountError}</p> : null}
      {action === "charge" ? (
        <ContractTypeAmounts index={index} form={form} locked={locked} />
      ) : null}
    </li>
  );
}

/**
 * Under a charge step: "Different amount by contract type" opens one amount per
 * contract type (handoff safety 11); an empty one pays the step's amount. Opens
 * by itself when some are set; read-only, it shows only when some are set.
 */
function ContractTypeAmounts({
  index,
  form,
  locked,
}: {
  index: number;
  form: ReturnType<typeof useForm<Values>>;
  locked: boolean;
}) {
  const panelId = useId();
  const amounts = useWatch({ control: form.control, name: `steps.${index}.amountByContractType` });
  const stepAmount = useWatch({ control: form.control, name: `steps.${index}.amount` });
  const count = countContractTypeAmounts(amounts);
  const [open, setOpen] = useState(count > 0);
  const errors = form.formState.errors.steps?.[index]?.amountByContractType;

  if (locked && count === 0) return null;
  const expanded = open || count > 0 || Boolean(errors);

  return (
    <div className="flex w-full flex-col gap-2 pl-7">
      {count > 0 || errors ? (
        // Something is set: the panel stays open ("Use one amount for everyone" clears it).
        <p className="text-xs text-label-secondary">
          Different amount by contract type
          {count > 0 ? <span className="text-label-tertiary"> · {count} set</span> : null}
        </p>
      ) : (
        <Button
          type="button"
          variant="ghost"
          className="h-7 w-fit gap-1 px-1.5 text-xs text-label-secondary"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
        >
          Different amount by contract type
          <IconChevronDown className={cn("size-3.5", expanded && "rotate-180")} />
        </Button>
      )}
      {expanded ? (
        <div id={panelId} className="flex flex-col gap-2">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-6 gap-y-2">
            {LADDER_CONTRACT_TYPES.map(({ key, label }) => {
              const error = errors?.[key]?.message;
              return (
                <li key={key} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm text-label">{label}</span>
                    <Controller
                      control={form.control}
                      name={`steps.${index}.amountByContractType.${key}`}
                      render={({ field, fieldState }) => (
                        <SettingsPillInput
                          aria-label={`Step ${index + 1} amount for ${label}`}
                          value={field.value ?? ""}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          sanitize={decimalOnly}
                          prefix="$"
                          placeholder={stepAmount || DEFAULT_CHARGE_AMOUNT}
                          invalid={Boolean(fieldState.error)}
                        />
                      )}
                    />
                  </div>
                  {error ? <p className="text-xs text-accent-red">{error}</p> : null}
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-label-tertiary">
            Left empty, a contract type pays the step&apos;s amount. The driver&apos;s contract on
            the event date decides.
          </p>
          {!locked && count > 0 ? (
            <Button
              type="button"
              variant="ghost"
              className="h-7 w-fit px-1.5 text-xs text-label-secondary"
              onClick={() => {
                form.setValue(`steps.${index}.amountByContractType`, emptyContractTypeAmounts(), {
                  shouldDirty: true,
                  shouldValidate: true,
                });
                setOpen(false);
              }}
            >
              Use one amount for everyone
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
