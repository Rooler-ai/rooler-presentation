"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { SegmentedControl, showSuccessToast } from "@/shared/ui";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { cn } from "@/shared/lib/cn";

import { isE164, toE164 } from "@/shared/schemas";

import { useAssistantsListForSelector } from "../hooks/use-assistants-list-query";
import { useByoPhoneNumbersQuery } from "../hooks/use-byo-phone-numbers-query";
import { useTriggerCallMutation } from "../hooks/use-trigger-call-mutation";
import { useCreateCallScheduleMutation } from "../hooks/use-create-call-schedule-mutation";
import { isScheduled } from "../model/call-schedule-form-schema";
import { showCallErrorToast } from "../lib/show-call-error-toast";
import {
  reconcileVariableValues,
  triggerCallDefaults,
  triggerCallFormSchema,
  triggerFormToRequest,
  triggerFormToScheduleRequest,
  type PlatformNumberMode,
  type TriggerCallFormValues,
  type TriggerCallOwner,
} from "../model/trigger-call-form-schema";
import {
  getRecipientKind,
  type RecipientPhone,
  type RecipientType,
} from "../model/recipient-types";
import type { VoiceAssistantSummary } from "../model/types";
import { AssistantSelector } from "./assistant-selector";
import { CallSettingCard, callControlClass } from "./call-setting-card";
import { RecipientPicker } from "./recipient-picker";
import { CallScheduleFields } from "./call-schedule-fields";
import { useScopeKey } from "@/shared/tenancy";

export interface TriggerCallFormProps {
  /** Preselected assistant (e.g. from a "Call driver about {topic}" flow). */
  presetAssistantUuid?: string;
  /**
   * Preselected phone numbers — used when the trigger form is opened from an
   * entity detail page that already knows them (driver / candidate / place).
   * Skips the recipient picker; a single number renders read-only, several
   * render as a number picker (e.g. a driver's primary + secondary).
   */
  presetToNumbers?: RecipientPhone[];
  /** Attach the resulting call to a domain entity. */
  owner?: TriggerCallOwner;
  onCancel: () => void;
  onTriggered?: () => void;
  className?: string;
}

export function TriggerCallForm({
  presetAssistantUuid,
  presetToNumbers,
  owner,
  onCancel,
  onTriggered,
  className,
}: TriggerCallFormProps) {
  const { items } = useAssistantsListForSelector();
  const triggerMutation = useTriggerCallMutation();
  const createScheduleMutation = useCreateCallScheduleMutation();
  const canCall = useCan(PERMISSIONS.VOICE_CALL);

  const [selected, setSelected] = useState<VoiceAssistantSummary | null>(null);
  useEffect(() => {
    if (!presetAssistantUuid) return;
    const found = items.find((a) => a.uuid === presetAssistantUuid) ?? null;
    setSelected(found);
  }, [presetAssistantUuid, items]);

  const initialVars = useMemo(() => selected?.variables ?? [], [selected]);

  const form = useForm<TriggerCallFormValues>({
    resolver: zodResolver(triggerCallFormSchema) as unknown as Resolver<TriggerCallFormValues>,
    defaultValues: {
      ...triggerCallDefaults(presetAssistantUuid, initialVars),
      to_number: presetToNumbers?.[0]?.number ?? "",
    },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // Reconcile variable inputs whenever the selected assistant changes.
  useEffect(() => {
    const vars = selected?.variables ?? [];
    const current = form.getValues("variable_values");
    form.setValue("variable_values", reconcileVariableValues(current, vars), {
      shouldDirty: false,
      shouldValidate: false,
    });
    if (selected?.uuid) {
      form.setValue("assistant_uuid", selected.uuid, { shouldValidate: true });
    }
  }, [selected, form]);

  // Recipient picker (only when no preset numbers). Backed by the shared
  // RecipientPicker which supports team members / drivers / vendors / brokers /
  // contacts — anything with a phone on file. Numbers are resolved via a
  // per-type GET endpoint declared on the recipient kind.
  const hasPresetNumber = Boolean(presetToNumbers?.length);
  const [recipientType, setRecipientType] = useState<RecipientType>("user");
  const [recipientUuid, setRecipientUuid] = useState<string | null>(null);
  const scopeKey = useScopeKey();

  const recipientQuery = useQuery({
    queryKey: ["trigger-call-recipient", scopeKey, recipientType, recipientUuid],
    queryFn: () => getRecipientKind(recipientType).resolve(recipientUuid as string),
    enabled: Boolean(scopeKey) && !hasPresetNumber && Boolean(recipientUuid),
  });

  // Every number the callee has on file: the preset list from the detail page,
  // or whatever the picked recipient's GET returned. More than one (a driver's
  // primary + secondary) turns the read-only number into a picker.
  const availablePhones: RecipientPhone[] = hasPresetNumber
    ? (presetToNumbers ?? [])
    : (recipientQuery.data?.phones ?? []);

  // The dispatcher's explicit pick — the default is DERIVED, not stored: the
  // primary is selected from the very first render (no empty dropdown, no
  // effect racing the paint), and a pick that no longer exists in the current
  // set (another recipient chosen) silently falls back to the new primary.
  const [pickedNumber, setPickedNumber] = useState<string | null>(null);
  const chosenNumber =
    pickedNumber && availablePhones.some((p) => p.number === pickedNumber)
      ? pickedNumber
      : (availablePhones[0]?.number ?? null);

  // Resolve the number that will actually go into the request — never the uuid.
  // Always normalized to E.164 — VAPI rejects anything else.
  const resolvedPhone: string = toE164(chosenNumber ?? "");

  // Mirror the resolved phone back into RHF state so the Zod schema's
  // `to_number.min(3)` check passes on submit. The submit handler ALSO
  // overrides `to_number` with `resolvedPhone` before sending — belt and
  // suspenders against any state race.
  useEffect(() => {
    if (hasPresetNumber) return;
    form.setValue("to_number", resolvedPhone, {
      shouldDirty: false,
      shouldValidate: false,
    });
  }, [hasPresetNumber, resolvedPhone, form]);

  const recipientMissingPhone =
    !hasPresetNumber && Boolean(recipientUuid) && !recipientQuery.isLoading && !resolvedPhone;
  const resolvedPhoneInvalid = Boolean(resolvedPhone) && !isE164(resolvedPhone);

  const variables = selected?.variables ?? [];
  const isBusy =
    triggerMutation.isPending || createScheduleMutation.isPending || form.formState.isSubmitting;
  const scheduled = isScheduled({ run_mode: form.watch("run_mode") });

  // BYO ("Custom") gating — need at least one imported phone number for the
  // Custom mode to be pickable. Disable the tab when none exist so the user
  // isn't led into a state the backend will reject.
  const byoQuery = useByoPhoneNumbersQuery();
  const byoNumbers = byoQuery.data ?? [];
  const hasByoNumbers = byoNumbers.length > 0;
  const platformMode = form.watch("use_platform_number");
  const phoneNumberUuid = form.watch("phone_number_uuid");

  // Rooler's shared Vapi pool only holds US numbers, and Vapi's free tier
  // rejects international outbound. Warn the user before they hit that 400 so
  // they know to import a BYO number for the destination country.
  const isInternational = resolvedPhone.startsWith("+") && !resolvedPhone.startsWith("+1");
  const platformIntlWarning = isInternational && platformMode !== "off" && !resolvedPhoneInvalid;

  // The effective owner: use the caller-supplied `owner` (entity detail page)
  // or fall back to the recipient picker's type + uuid.
  const effectiveOwner = useMemo<TriggerCallOwner | undefined>(() => {
    if (owner) return owner;
    if (recipientUuid)
      return { owner_type: getRecipientKind(recipientType).ownerType, owner_uuid: recipientUuid };
    return undefined;
  }, [owner, recipientType, recipientUuid]);

  const customModeBlocked = platformMode === "off" && !phoneNumberUuid;

  const canSubmit =
    Boolean(selected) &&
    Boolean(resolvedPhone) &&
    !resolvedPhoneInvalid &&
    !isBusy &&
    !recipientQuery.isLoading &&
    !recipientMissingPhone &&
    !customModeBlocked;

  // Which number to dial, when the callee has more than one on file.
  const numberPicker =
    availablePhones.length > 1 ? (
      <Select
        value={chosenNumber ?? ""}
        onValueChange={(v) => setPickedNumber(v)}
        disabled={isBusy}
      >
        <SelectTrigger className="h-8 w-fit gap-2" aria-label="Number to call">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {availablePhones.map((p) => (
            <SelectItem key={p.number} value={p.number}>
              {p.label} — {toE164(p.number) || p.number}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ) : null;

  const handleSubmit = async (values: TriggerCallFormValues) => {
    // Always send the resolved phone — never a uuid — regardless of what the
    // form's `to_number` field may hold (it stays hidden in the recipient-picker
    // branch and is only used by the read-only preset branch).
    try {
      if (isScheduled(values)) {
        // A cadence: nothing is dialled now — the schedule's first tick does that.
        await createScheduleMutation.mutateAsync(
          triggerFormToScheduleRequest(
            { ...values, to_number: resolvedPhone },
            selected,
            effectiveOwner,
            resolvedPhone,
          ),
        );
        showSuccessToast("Schedule created");
      } else {
        await triggerMutation.mutateAsync(
          triggerFormToRequest({ ...values, to_number: resolvedPhone }, selected, effectiveOwner),
        );
        showSuccessToast("Call queued");
      }
      onTriggered?.();
    } catch (error) {
      showCallErrorToast(
        error,
        isScheduled(values) ? "Failed to create schedule" : "Failed to trigger call",
      );
    }
  };

  /* Custom is offered only once a BYO number exists to dial from: the mock
     draws all three, but a choice whose only outcome is a blocked submit is
     worse than one that isn't there — the card's own sentence says how to
     unlock it. `customModeBlocked` still guards a value set elsewhere. */
  const outboundOptions = hasByoNumbers
    ? ([
        { value: "auto", label: "Auto" },
        { value: "on", label: "Platform" },
        { value: "off", label: "Custom" },
      ] as const)
    : ([
        { value: "auto", label: "Auto" },
        { value: "on", label: "Platform" },
      ] as const);

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit)}
        className={cn("flex min-h-0 flex-1 flex-col", className)}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
          <FormField
            control={form.control}
            name="assistant_uuid"
            render={() => (
              <FormItem>
                <FormControl>
                  <AssistantSelector
                    value={selected?.uuid ?? null}
                    onChange={(_uuid, a) => setSelected(a)}
                    className={callControlClass}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {hasPresetNumber ? (
            <CallSettingCard title="Calling">
              <div className="flex items-center justify-between gap-3">
                {numberPicker ?? (
                  <span className="font-mono text-sm text-label">{resolvedPhone}</span>
                )}
                {resolvedPhoneInvalid ? (
                  <p className="max-w-[60%] text-right text-xs text-accent-red">
                    Not a valid E.164 number — fix it on the profile.
                  </p>
                ) : null}
              </div>
            </CallSettingCard>
          ) : (
            <RecipientPicker
              type={recipientType}
              onTypeChange={setRecipientType}
              uuid={recipientUuid}
              onUuidChange={setRecipientUuid}
              status={
                recipientUuid ? (
                  recipientQuery.isLoading ? (
                    <p className="text-xs text-label-tertiary">Loading phone…</p>
                  ) : recipientMissingPhone ? (
                    <p className="text-xs text-accent-red">
                      This {getRecipientKind(recipientType).label.toLowerCase()} has no phone on
                      file — pick another recipient or add a number to their profile.
                    </p>
                  ) : resolvedPhoneInvalid ? (
                    <p className="text-xs text-accent-red">
                      Phone on file ({resolvedPhone}) is not a valid E.164 number — fix it on the
                      recipient&apos;s profile.
                    </p>
                  ) : numberPicker ? (
                    <div className="flex items-center gap-2">{numberPicker}</div>
                  ) : (
                    <p className="font-mono text-xs text-label-tertiary">→ {resolvedPhone}</p>
                  )
                ) : null
              }
            />
          )}

          {variables.length > 0 ? (
            <CallSettingCard
              title="Call variables"
              description="These will replace placeholders in the assistant's prompt."
            >
              <div className="flex flex-col gap-3">
                {variables.map((v) => (
                  <FormField
                    key={v}
                    control={form.control}
                    name={`variable_values.${v}` as const}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono text-xs text-label-secondary">{`{{${v}}}`}</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            value={field.value ?? ""}
                            autoComplete="off"
                            className={callControlClass}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
            </CallSettingCard>
          ) : null}

          <CallScheduleFields />

          <CallSettingCard
            title="Outbound number"
            description={
              <>
                Auto lets the backend pick. Platform dials from Rooler&apos;s shared pool; Custom
                uses a BYO imported number.
                {hasByoNumbers ? null : " Import a number under Telephony to enable Custom."}
              </>
            }
          >
            <FormField
              control={form.control}
              name="use_platform_number"
              render={({ field }) => (
                <FormItem>
                  <SegmentedControl
                    value={field.value}
                    onValueChange={(v) => field.onChange(v as PlatformNumberMode)}
                    options={outboundOptions}
                    size="md"
                    ariaLabel="Outbound number"
                    className="flex w-full rounded-xl border border-line [&>button]:w-auto [&>button]:flex-1"
                  />
                </FormItem>
              )}
            />
            {platformIntlWarning ? (
              <p className="rounded-xl border border-accent-orange/40 bg-accent-orange/10 p-2 text-xs text-label">
                <span className="font-mono">{resolvedPhone}</span> looks international.
                Rooler&apos;s platform pool only dials US numbers — Vapi will reject this call.
                {hasByoNumbers
                  ? " Switch to Custom and pick a BYO number that supports this country."
                  : " Import a matching BYO number under Telephony first."}
              </p>
            ) : null}
          </CallSettingCard>

          {platformMode === "off" ? (
            <CallSettingCard title="From number">
              <FormField
                control={form.control}
                name="phone_number_uuid"
                render={({ field }) => (
                  <FormItem>
                    <Select value={field.value || ""} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className={callControlClass}>
                          <SelectValue placeholder="Pick a BYO number" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {byoNumbers.map((n) => (
                          <SelectItem key={n.uuid} value={n.uuid}>
                            {n.name ? `${n.name} — ${n.e164}` : (n.e164 ?? n.uuid)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CallSettingCard>
          ) : null}
        </div>

        <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-line p-4">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isBusy}
            className="h-9 w-30 cursor-pointer rounded-xl shadow-none"
          >
            Cancel
          </Button>
          {canCall ? (
            <Button
              type="submit"
              disabled={!canSubmit}
              className="h-9 w-30 cursor-pointer rounded-xl"
            >
              {isBusy
                ? scheduled
                  ? "Saving…"
                  : "Dialing…"
                : scheduled
                  ? "Schedule call"
                  : "Trigger call"}
            </Button>
          ) : null}
        </footer>
      </form>
    </Form>
  );
}
