"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";

import {
  InterviewType,
  type CalendarProvider,
  type InterviewCreate,
} from "@/shared/api/generated/models";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { ComboboxSelector } from "@/shared/ui/components/combobox-selector";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldMultiClassName,
  floatingFieldSelectClassName,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { cn } from "@/shared/lib/cn";

import { useCandidateOptionsQuery } from "../hooks/use-candidate-options-query";
import { useCreateInterviewMutation } from "../hooks/use-create-interview-mutation";
import { useMeetingProvidersQuery } from "../hooks/use-meeting-providers-query";
import { IntegrationConnectLink } from "./integration-connect-link";
import { INTERVIEW_TYPE_OPTIONS } from "../model/interview-config";
import {
  interviewCreateFormSchema,
  type InterviewCreateFormValues,
} from "../lib/interview-create-form.schema";
import { datetimeLocalToIso } from "../lib/datetime-local";
import { ScheduledAtPicker } from "./scheduled-at-picker";
import { InterviewerSelector } from "./interviewer-selector";
import { CalendarSaveSelect } from "./calendar-save-select";

export interface InterviewCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pre-selects this day (at 09:00 local) in the "Scheduled at" field on open. */
  initialDate?: Date | null;
  /** Pre-selects this candidate on open (candidate detail's "+ New meeting"). */
  initialCandidateUuid?: string;
  /**
   * Runs after a successful create — lets callers outside this feature refresh
   * their own interview lists (the mutation only invalidates the calendar feed).
   */
  onCreated?: () => void;
}

/**
 * Meeting types that are backed by an integration — each is only selectable when
 * `/api/v1/integrations/providers` reports a matching connected provider. Keyed
 * by `InterviewType`; matched against the provider key/display name.
 */
const PROVIDER_BACKED_TYPES: Partial<Record<InterviewType, RegExp>> = {
  [InterviewType.zoom]: /zoom/i,
};

/** Form defaults; `date` pre-selects the scheduled day at 09:00 local. */
function buildDefaults(date?: Date | null, candidateUuid?: string): InterviewCreateFormValues {
  return {
    candidate_uuid: candidateUuid ?? "",
    interview_type: InterviewType.phone,
    title: "",
    scheduled_at: date ? `${format(date, "yyyy-MM-dd")}T09:00` : "",
    duration_minutes: "30",
    location: "",
    meeting_link: "",
    interviewer_user_uuids: [],
    calendar_providers: [],
  };
}

/**
 * "New meeting" modal (Figma 2796:45312) for the HR meetings calendar and the
 * candidate detail page. Collects the minimum an interview needs — candidate,
 * type, slot — plus optional logistics, and POSTs to `/api/v1/hr/interviews`.
 * Float-label fields; the candidate list loads only while the dialog is open.
 */
export function InterviewCreateDialog({
  open,
  onOpenChange,
  initialDate,
  initialCandidateUuid,
  onCreated,
}: InterviewCreateDialogProps) {
  const createMutation = useCreateInterviewMutation();
  const { options: candidateOptions, isLoading: loadingCandidates } =
    useCandidateOptionsQuery(open);
  const { hasProvider, isLoading: loadingProviders } = useMeetingProvidersQuery(open);

  const form = useForm<InterviewCreateFormValues>({
    resolver: zodResolver(
      interviewCreateFormSchema,
    ) as unknown as Resolver<InterviewCreateFormValues>,
    defaultValues: buildDefaults(initialDate, initialCandidateUuid),
    mode: "onSubmit",
  });

  // Re-seed the form each time the dialog opens so it reflects the day the user
  // launched it from (the calendar FAB passes the viewed date).
  useEffect(() => {
    if (open) form.reset(buildDefaults(initialDate, initialCandidateUuid));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDate, initialCandidateUuid]);

  const isPending = createMutation.isPending;

  const handleOpenChange = (next: boolean) => {
    if (!next) form.reset();
    onOpenChange(next);
  };

  const onSubmit = async (values: InterviewCreateFormValues) => {
    // `calendars` is a write-only directive not yet in the generated
    // `InterviewCreate` (the spec still exposes the singular `calendar`); the
    // backend already accepts the array, so send it alongside the typed fields.
    const data: InterviewCreate & { calendars?: CalendarProvider[] } = {
      candidate_uuid: values.candidate_uuid,
      interview_type: values.interview_type,
      title: values.title || null,
      scheduled_at: datetimeLocalToIso(values.scheduled_at),
      duration_minutes: values.duration_minutes ? Number(values.duration_minutes) : undefined,
      location: values.location || null,
      meeting_link: values.meeting_link || null,
      interviewer_user_uuids: values.interviewer_user_uuids,
      calendars: values.calendar_providers.length
        ? (values.calendar_providers as CalendarProvider[])
        : undefined,
    };
    try {
      await createMutation.mutateAsync(data);
      showSuccessToast("Meeting scheduled.");
      onCreated?.();
      handleOpenChange(false);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="gap-0 rounded-3xl p-0 sm:max-w-[480px]"
      >
        <div className="flex h-[54px] items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            New meeting
          </DialogTitle>
          <DialogClose
            disabled={isPending}
            className="text-base leading-5 font-medium text-status-red outline-none disabled:opacity-60"
          >
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <div className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto border-b border-line p-4">
              <FormField
                control={form.control}
                name="candidate_uuid"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                      Candidate
                    </FloatingLabel>
                    <FormControl>
                      <ComboboxSelector
                        value={field.value || null}
                        onChange={(v) => field.onChange(v ?? "")}
                        options={candidateOptions}
                        placeholder=""
                        searchPlaceholder="Search candidates…"
                        emptyMessage={loadingCandidates ? "Loading…" : "No candidates found."}
                        isLoading={loadingCandidates}
                        enableLocalFilter
                        // Launched from a candidate's page — the candidate is
                        // fixed, the field only shows who the meeting is for.
                        disabled={Boolean(initialCandidateUuid)}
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

              <div className="grid grid-cols-2 gap-2">
                <FormField
                  control={form.control}
                  name="interview_type"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      {/* The type always holds a value (defaults to Phone). */}
                      <FloatingLabel floated floatOnFocus={false}>
                        Type
                      </FloatingLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger
                            className={cn(
                              floatingFieldSelectClassName,
                              floatingFieldFloatedPadding,
                            )}
                          >
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {INTERVIEW_TYPE_OPTIONS.map((opt) => {
                            const providerTest = PROVIDER_BACKED_TYPES[opt.value];
                            // Gate provider-backed types (e.g. Zoom) until the
                            // integration is connected; don't disable while the
                            // providers feed is still loading.
                            const gated =
                              Boolean(providerTest) &&
                              !loadingProviders &&
                              !hasProvider(providerTest as RegExp);
                            return (
                              <SelectItem key={opt.value} value={opt.value} disabled={gated}>
                                <span className="flex w-full items-center gap-2">
                                  {opt.label}
                                  {gated ? (
                                    <>
                                      <span className="text-xs text-label-tertiary">
                                        — Not connected
                                      </span>
                                      <IntegrationConnectLink className="ml-auto" />
                                    </>
                                  ) : null}
                                </span>
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      <FloatingLabel floated={Boolean(field.value)}>Title</FloatingLabel>
                      <FormControl>
                        <Input
                          {...field}
                          className={cn(
                            floatingFieldInputClassName,
                            field.value && floatingFieldFloatedPadding,
                          )}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <FormField
                  control={form.control}
                  name="scheduled_at"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      {/* The picker trigger carries its own icon + placeholder,
                          so the shrunk label only appears once a slot is set. */}
                      {field.value ? (
                        <FloatingLabel floated floatOnFocus={false}>
                          Scheduled at
                        </FloatingLabel>
                      ) : null}
                      <FormControl>
                        <ScheduledAtPicker
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Scheduled at"
                          className={cn(
                            floatingFieldSelectClassName,
                            field.value ? floatingFieldFloatedPadding : "text-label-secondary",
                          )}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="duration_minutes"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      <FloatingLabel floated={Boolean(field.value)}>Duration (min)</FloatingLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="numeric"
                          className={cn(
                            floatingFieldInputClassName,
                            field.value && floatingFieldFloatedPadding,
                          )}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)}>Location</FloatingLabel>
                    <FormControl>
                      <Input
                        {...field}
                        className={cn(
                          floatingFieldInputClassName,
                          field.value && floatingFieldFloatedPadding,
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="meeting_link"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)}>Meeting link</FloatingLabel>
                    <FormControl>
                      <Input
                        {...field}
                        className={cn(
                          floatingFieldInputClassName,
                          field.value && floatingFieldFloatedPadding,
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="interviewer_user_uuids"
                render={({ field }) => (
                  <FormItem className="group relative">
                    {/* This picker takes typed input, so the label lifts on
                        focus too — otherwise the search term is drawn straight
                        over it. */}
                    <FloatingLabel floated={field.value.length > 0}>Interviewers</FloatingLabel>
                    <FormControl>
                      <InterviewerSelector
                        value={field.value}
                        onChange={field.onChange}
                        enabled={open}
                        placeholder=""
                        className={cn(
                          floatingFieldMultiClassName,
                          field.value.length > 0
                            ? floatingFieldFloatedPadding
                            : "group-focus-within:pt-[22px] group-focus-within:pb-2",
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Calendar-sync card (Figma 2796:45312): Outlook / Google
                  Calendar rows with live connected/not-connected state. */}
              <FormField
                control={form.control}
                name="calendar_providers"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <CalendarSaveSelect
                        value={field.value}
                        onChange={field.onChange}
                        enabled={open}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end gap-2 p-4">
              <Button
                type="button"
                variant="outline"
                className="h-9 w-[140px] rounded-xl"
                onClick={() => handleOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" className="h-9 w-[140px] rounded-xl" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Scheduling…
                  </>
                ) : (
                  "Schedule meeting"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
