"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { showSuccessToast } from "@/shared/ui";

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
import { Textarea } from "@/shared/ui/components/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { cn } from "@/shared/lib/cn";

import {
  AssistantSelector,
  CallScheduleFields,
  RecipientMultiPicker,
  isScheduled,
  showCallErrorToast,
  useAssistantsListForSelector,
  useByoPhoneNumbersQuery,
  useCreateCallScheduleMutation,
  type PlatformNumberMode,
  type VoiceAssistantSummary,
} from "@/entities/voice-assistant";

import {
  batchCreateDefaults,
  batchCreateFormSchema,
  batchFormToRequest,
  batchFormToScheduleRequest,
  countBatchTargets,
  parseTargets,
  reconcileBatchVariables,
  toBatchRecipientValues,
  type BatchCreateFormValues,
} from "../model/batch-create-form-schema";
import { useCreateBatchMutation } from "../hooks/use-create-batch-mutation";

export interface CreateBatchFormProps {
  onCancel: () => void;
  onCreated?: () => void;
  className?: string;
}

export function CreateBatchForm({ onCancel, onCreated, className }: CreateBatchFormProps) {
  const { items } = useAssistantsListForSelector();
  const createMutation = useCreateBatchMutation();
  const createScheduleMutation = useCreateCallScheduleMutation();
  const canCall = useCan(PERMISSIONS.VOICE_CALL);

  const [selected, setSelected] = useState<VoiceAssistantSummary | null>(null);

  const form = useForm<BatchCreateFormValues>({
    resolver: zodResolver(batchCreateFormSchema) as unknown as Resolver<BatchCreateFormValues>,
    defaultValues: batchCreateDefaults(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    const vars = selected?.variables ?? [];
    const current = form.getValues("variable_values");
    form.setValue("variable_values", reconcileBatchVariables(current, vars), {
      shouldDirty: false,
      shouldValidate: false,
    });
    if (selected?.uuid) {
      form.setValue("assistant_uuid", selected.uuid, { shouldValidate: true });
    }
  }, [selected, form]);

  const byoQuery = useByoPhoneNumbersQuery();
  const byoNumbers = byoQuery.data ?? [];
  const hasByoNumbers = byoNumbers.length > 0;
  const platformMode = form.watch("use_platform_number");

  const targetsText = form.watch("targets_text");
  const recipients = form.watch("recipients");
  const runMode = form.watch("run_mode");
  const scheduled = isScheduled({ run_mode: runMode });
  const parsedTargets = useMemo(() => parseTargets(targetsText), [targetsText]);
  const targetCount = useMemo(
    () => countBatchTargets({ recipients, targets_text: targetsText, run_mode: runMode }),
    [recipients, targetsText, runMode],
  );
  // The picker's own selection state is just `{type, uuid}`; the resolved
  // label + phone are written back into the same rows so submit needs no fetch.
  const pickedRecipients = useMemo(
    () => recipients.map(({ type, uuid }) => ({ type, uuid })),
    [recipients],
  );

  const variables = selected?.variables ?? [];
  const isBusy =
    createMutation.isPending || createScheduleMutation.isPending || form.formState.isSubmitting;

  const handleSubmit = async (values: BatchCreateFormValues) => {
    try {
      if (isScheduled(values)) {
        // A cadence: no call is placed now — the schedule's first tick does that.
        await createScheduleMutation.mutateAsync(
          batchFormToScheduleRequest(values, selected?.name),
        );
        showSuccessToast("Schedule created");
      } else {
        await createMutation.mutateAsync(batchFormToRequest(values));
        showSuccessToast("Batch created");
      }
      onCreated?.();
    } catch (error) {
      showCallErrorToast(
        error,
        isScheduled(values) ? "Failed to create schedule" : "Failed to create batch",
      );
    }
  };

  // Bind hidden assistant list so we can find "selected" when user changes picker.
  const findAssistant = (uuid: string | null) => items.find((a) => a.uuid === uuid) ?? null;

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit)}
        className={cn("flex flex-col gap-6", className)}
      >
        <div className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Batch name</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="April driver check-ins" autoComplete="off" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="assistant_uuid"
            render={() => (
              <FormItem>
                <FormLabel>
                  Call type <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <AssistantSelector
                    value={selected?.uuid ?? null}
                    onChange={(uuid) => setSelected(findAssistant(uuid))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="recipients"
            render={() => (
              <FormItem>
                <FormLabel>
                  Recipients <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <RecipientMultiPicker
                    value={pickedRecipients}
                    onChange={(next) =>
                      form.setValue(
                        "recipients",
                        next.map((r) => {
                          const known = recipients.find(
                            (k) => k.type === r.type && k.uuid === r.uuid,
                          );
                          return known ?? { ...r, label: "", phone: null };
                        }),
                        { shouldDirty: true, shouldValidate: false },
                      )
                    }
                    onResolved={(resolved) =>
                      form.setValue("recipients", toBatchRecipientValues(resolved), {
                        shouldDirty: false,
                        shouldValidate: false,
                      })
                    }
                  />
                </FormControl>
                <p className="text-xs text-muted-foreground">
                  Pick drivers, users, vendors, brokers or contacts — their phone on file is
                  dialled. Add numbers we don&apos;t have on record below.
                </p>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="targets_text"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Extra numbers</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    rows={3}
                    placeholder={"+15551234567\n+15559876543"}
                    className="font-mono text-sm"
                  />
                </FormControl>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    Optional. One per line (or comma/semicolon separated). Max 1000 targets in
                    total; duplicates across recipients and numbers are removed.
                  </p>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {targetCount} unique target{targetCount === 1 ? "" : "s"}
                  </span>
                </div>
                {parsedTargets.duplicates > 0 || parsedTargets.invalid.length > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {parsedTargets.duplicates > 0
                      ? `${parsedTargets.duplicates} duplicate${
                          parsedTargets.duplicates === 1 ? "" : "s"
                        } will be skipped. `
                      : ""}
                    {parsedTargets.invalid.length > 0
                      ? `${parsedTargets.invalid.length} invalid entr${
                          parsedTargets.invalid.length === 1 ? "y" : "ies"
                        } (${parsedTargets.invalid.slice(0, 2).join(", ")}${
                          parsedTargets.invalid.length > 2 ? "…" : ""
                        }).`
                      : ""}
                  </p>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />

          {variables.length > 0 ? (
            <div className="space-y-3 rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">Shared call variables</p>
                <p className="text-xs text-muted-foreground">
                  Applied to every target in this batch.
                </p>
              </div>
              {variables.map((v) => (
                <FormField
                  key={v}
                  control={form.control}
                  name={`variable_values.${v}` as const}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-mono text-xs">{`{{${v}}}`}</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value ?? ""} autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}
            </div>
          ) : null}

          <CallScheduleFields />

          <FormField
            control={form.control}
            name="stagger_seconds"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Stagger (seconds between calls)</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="number"
                    inputMode="numeric"
                    placeholder="5"
                    autoComplete="off"
                  />
                </FormControl>
                <p className="text-xs text-muted-foreground">
                  Space dials out to avoid carrier rate limits. Leave blank for provider default.
                </p>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="use_platform_number"
            render={({ field }) => (
              <FormItem className="space-y-3 rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel className="text-sm">Outbound number</FormLabel>
                  <p className="text-xs text-muted-foreground">
                    Auto lets the backend pick. Platform dials from Rooler&apos;s shared pool;
                    Custom uses a BYO imported number.
                    {hasByoNumbers ? null : " Import a number under Telephony to enable Custom."}
                  </p>
                </div>
                <FormControl>
                  <Tabs
                    value={field.value}
                    onValueChange={(v) => field.onChange(v as PlatformNumberMode)}
                  >
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="auto">Auto</TabsTrigger>
                      <TabsTrigger value="on">Platform</TabsTrigger>
                      <TabsTrigger value="off" disabled={!hasByoNumbers}>
                        Custom
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </FormControl>
              </FormItem>
            )}
          />

          {platformMode === "off" ? (
            <FormField
              control={form.control}
              name="phone_number_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    From number <span className="text-destructive">*</span>
                  </FormLabel>
                  <Select value={field.value || ""} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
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
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isBusy}>
            Cancel
          </Button>
          {canCall ? (
            <Button type="submit" disabled={isBusy || !selected || targetCount === 0}>
              {isBusy
                ? "Creating…"
                : scheduled
                  ? `Schedule (${targetCount})`
                  : `Start batch (${targetCount})`}
            </Button>
          ) : null}
        </div>
      </form>
    </Form>
  );
}
