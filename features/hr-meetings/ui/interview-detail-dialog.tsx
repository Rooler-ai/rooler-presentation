"use client";

import { useEffect, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import {
  ArrowRight,
  CalendarDays,
  CalendarX,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Hourglass,
  Loader2,
  MapPin,
  MessageSquareText,
  Pencil,
  Trash2,
  Users,
  Video,
} from "lucide-react";

import { InterviewStatus } from "@/shared/api/generated/models";
import type { InterviewRead, InterviewUpdate } from "@/shared/api/generated/models";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Button } from "@/shared/ui/components/button";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";

import { useInterviewQuery } from "../hooks/use-interview-query";
import { useUpdateInterviewMutation } from "../hooks/use-update-interview-mutation";
import { useDeleteInterviewMutation } from "../hooks/use-delete-interview-mutation";
import {
  getInterviewTypeInfo,
  INTERVIEW_STATUS_CONFIG,
  INTERVIEW_STATUS_OPTIONS,
  INTERVIEW_TYPE_OPTIONS,
} from "../model/interview-config";
import {
  interviewUpdateFormSchema,
  type InterviewUpdateFormValues,
} from "../lib/interview-update-form.schema";
import { datetimeLocalToIso, isoToDatetimeLocal } from "../lib/datetime-local";
import { ScheduledAtPicker } from "./scheduled-at-picker";
import { InterviewerSelector } from "./interviewer-selector";

export interface InterviewDetailDialogProps {
  /** Selected interview uuid, or null when closed. */
  interviewUuid: string | null;
  onOpenChange: (open: boolean) => void;
}

type Mode = "view" | "edit";

/**
 * Meeting detail modal opened from the HR meetings calendar. Fetches the full
 * interview (`GET …/{uuid}`) and shows a "briefing slip": a status-tinted header
 * with the type glyph, a date/time/duration schedule strip, and the meeting's
 * logistics. Toggling to Edit reveals the same fields as a form that PATCHes the
 * same endpoint.
 */
export function InterviewDetailDialog({ interviewUuid, onOpenChange }: InterviewDetailDialogProps) {
  const [mode, setMode] = useState<Mode>("view");
  const { data, isLoading } = useInterviewQuery(interviewUuid);

  // Always reopen in view mode when a different event is selected.
  useEffect(() => {
    setMode("view");
  }, [interviewUuid]);

  return (
    <Dialog open={Boolean(interviewUuid)} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {isLoading || !data ? (
          <div className="flex h-56 items-center justify-center">
            {/* Radix requires a DialogTitle in every DialogContent; the view/edit
                states supply their own, so cover the loading state here. */}
            <DialogTitle className="sr-only">Meeting details</DialogTitle>
            <DialogDescription className="sr-only">Loading meeting details…</DialogDescription>
            <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden />
            <span className="sr-only">Loading meeting…</span>
          </div>
        ) : mode === "view" ? (
          <InterviewDetailView
            interview={data}
            onEdit={() => setMode("edit")}
            onClose={() => onOpenChange(false)}
          />
        ) : (
          <InterviewDetailEdit
            interview={data}
            onCancel={() => setMode("view")}
            onSaved={() => setMode("view")}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* View mode                                                          */
/* ------------------------------------------------------------------ */

/** Two-letter initials from a full name, "?" when unusable. */
function initialsFromName(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const a = parts[0]?.[0] ?? "";
  const b = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return `${a}${b}`.toUpperCase() || "?";
}

function StatusHeader({
  interview,
  onStatusChange,
  pending,
}: {
  interview: InterviewRead;
  onStatusChange: (next: InterviewStatus) => void;
  pending: boolean;
}) {
  const status = INTERVIEW_STATUS_CONFIG[interview.status];
  const type = getInterviewTypeInfo(interview.interview_type);
  const TypeIcon = type.icon;
  const canUpdate = useCan(PERMISSIONS.INTERVIEW_UPDATE);

  return (
    <DialogHeader className="space-y-0 border-b p-0 text-left">
      <div
        // pr-12 leaves the top-right corner clear for the dialog's close (X) button.
        className="flex items-start gap-3.5 py-5 pr-12 pl-6"
        // Status tint: a faint wash of the accent, anchored by a solid left rail.
        style={{
          backgroundColor: `${status.color}0f`,
          boxShadow: `inset 3px 0 0 0 ${status.color}`,
        }}
      >
        <span
          aria-hidden
          className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl border"
          style={{
            borderColor: `${status.color}59`,
            backgroundColor: `${status.color}1f`,
            color: status.color,
          }}
        >
          <TypeIcon className="size-5" />
        </span>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <DialogTitle className="truncate text-base font-semibold leading-tight">
            {interview.title}
          </DialogTitle>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            {/* Inline status control — change status without opening the edit form. */}
            {canUpdate ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild disabled={pending}>
                  <button
                    type="button"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] outline-none transition-[filter] hover:brightness-95 focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-60 dark:hover:brightness-110"
                    style={{ backgroundColor: `${status.color}24`, color: status.color }}
                    aria-label="Change status"
                  >
                    <span aria-hidden className="size-1.5 rounded-full bg-current" />
                    {status.label}
                    {pending ? (
                      <Loader2 className="size-3 animate-spin" aria-hidden />
                    ) : (
                      <ChevronDown className="size-3 opacity-70" aria-hidden />
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-48">
                  <DropdownMenuLabel className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Set status
                  </DropdownMenuLabel>
                  {INTERVIEW_STATUS_OPTIONS.map((opt) => {
                    const cfg = INTERVIEW_STATUS_CONFIG[opt.value];
                    const active = opt.value === interview.status;
                    return (
                      <DropdownMenuItem
                        key={opt.value}
                        onSelect={() => onStatusChange(opt.value)}
                        className="gap-2"
                      >
                        <span
                          aria-hidden
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: cfg.color }}
                        />
                        <span className="flex-1">{opt.label}</span>
                        {active ? <Check className="size-3.5 text-muted-foreground" /> : null}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <span
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]"
                style={{ backgroundColor: `${status.color}24`, color: status.color }}
              >
                <span aria-hidden className="size-1.5 rounded-full bg-current" />
                {status.label}
              </span>
            )}

            <DialogDescription className="min-w-0 truncate text-xs text-muted-foreground">
              {type.label} interview
            </DialogDescription>
          </div>
        </div>
      </div>
    </DialogHeader>
  );
}

/**
 * Signature element: the itinerary band. Reads DATE · START→END · DURATION, with
 * the end time derived from the start + duration so the meeting window is visible
 * without mental math.
 */
function ItineraryBand({ interview }: { interview: InterviewRead }) {
  const start = new Date(interview.scheduled_at);
  const end = new Date(start.getTime() + (interview.duration_minutes || 0) * 60_000);

  return (
    <div className="grid grid-cols-3 divide-x border-b bg-muted/20">
      <div className="flex flex-col gap-1 px-5 py-4">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <CalendarDays className="size-3" aria-hidden />
          Date
        </span>
        <span className="text-base font-semibold tracking-tight text-foreground">
          {format(start, "EEE, MMM d")}
        </span>
      </div>

      <div className="flex flex-col gap-1 px-5 py-4">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <Clock className="size-3" aria-hidden />
          Time
        </span>
        <span className="flex flex-wrap items-center gap-1.5 text-base font-semibold tracking-tight text-foreground tabular-nums">
          {format(start, "h:mm a")}
          <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
          {format(end, "h:mm a")}
        </span>
      </div>

      <div className="flex flex-col gap-1 px-5 py-4">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <Hourglass className="size-3" aria-hidden />
          Duration
        </span>
        <span className="text-base font-semibold tracking-tight text-foreground tabular-nums">
          {interview.duration_minutes} min
        </span>
      </div>
    </div>
  );
}

function MetaTile({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof MapPin;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        <Icon className="size-3" aria-hidden />
        {label}
      </span>
      <div className="min-w-0 text-sm text-foreground">{children}</div>
    </div>
  );
}

function InterviewDetailView({
  interview,
  onEdit,
  onClose,
}: {
  interview: InterviewRead;
  onEdit: () => void;
  onClose: () => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const deleteMutation = useDeleteInterviewMutation();
  const updateMutation = useUpdateInterviewMutation();
  const status = INTERVIEW_STATUS_CONFIG[interview.status];
  const interviewers = (interview.interviewers ?? []).map((i) => i.full_name).filter(Boolean);

  const isCancelled = interview.status === InterviewStatus.cancelled;
  const candidateName = interview.candidate?.full_name;

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(interview.uuid);
      showSuccessToast("Meeting deleted.");
      setConfirmOpen(false);
      onClose();
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleCancelMeeting = async () => {
    try {
      await updateMutation.mutateAsync({
        uuid: interview.uuid,
        data: { status: InterviewStatus.cancelled },
      });
      showSuccessToast("Meeting cancelled.");
      setCancelOpen(false);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleStatusChange = async (next: InterviewStatus) => {
    if (next === interview.status) return;
    try {
      await updateMutation.mutateAsync({ uuid: interview.uuid, data: { status: next } });
      showSuccessToast(`Status set to ${INTERVIEW_STATUS_CONFIG[next].label}.`);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const hasMeta = Boolean(interview.location) || interviewers.length > 0;

  return (
    <>
      <StatusHeader
        interview={interview}
        onStatusChange={handleStatusChange}
        pending={updateMutation.isPending}
      />
      <ItineraryBand interview={interview} />

      <div className="flex min-w-0 flex-col gap-5 px-6 py-5">
        {/* Candidate — the body's anchor. */}
        <div className="flex items-center gap-3">
          <Avatar className="size-10">
            <AvatarFallback
              className="text-xs font-semibold"
              style={{ backgroundColor: `${status.color}1f`, color: status.color }}
            >
              {initialsFromName(candidateName)}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold text-foreground">
              {candidateName ?? "No candidate linked"}
            </span>
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              Candidate
            </span>
          </div>
        </div>

        {/* Primary live action — join the call. */}
        {interview.meeting_link ? (
          <a
            href={interview.meeting_link}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Video className="size-4 shrink-0 text-primary" aria-hidden />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium text-foreground">Join meeting</span>
                <span className="truncate text-xs text-muted-foreground">
                  {interview.meeting_link}
                </span>
              </span>
            </span>
            <ExternalLink
              className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
              aria-hidden
            />
          </a>
        ) : null}

        {/* Logistics. */}
        {hasMeta ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            {interview.location ? (
              <MetaTile icon={MapPin} label="Location">
                <span className="block truncate">{interview.location}</span>
              </MetaTile>
            ) : null}
            {interviewers.length > 0 ? (
              <MetaTile icon={Users} label="Interviewers">
                <span className="block truncate">{interviewers.join(", ")}</span>
              </MetaTile>
            ) : null}
          </div>
        ) : null}

        {/* Feedback. */}
        {interview.feedback ? (
          <MetaTile icon={MessageSquareText} label="Feedback">
            <p className="mt-1 rounded-lg bg-muted/50 px-3 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
              {interview.feedback}
            </p>
          </MetaTile>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 px-6 py-4">
        <div className="flex gap-1">
          {!isCancelled ? (
            <Can permission={PERMISSIONS.INTERVIEW_UPDATE}>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => setCancelOpen(true)}
              >
                <CalendarX className="mr-2 size-4" /> Cancel
              </Button>
            </Can>
          ) : null}
          <Can permission={PERMISSIONS.INTERVIEW_DELETE}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setConfirmOpen(true)}
            >
              <Trash2 className="mr-2 size-4" /> Delete
            </Button>
          </Can>
        </div>

        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Can permission={PERMISSIONS.INTERVIEW_UPDATE}>
            <Button type="button" onClick={onEdit}>
              <Pencil className="mr-2 size-4" /> Edit meeting
            </Button>
          </Can>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        contentClassName="sm:max-w-sm"
        title="Delete this meeting?"
        description="This permanently removes the interview from the calendar. This cannot be undone."
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        contentClassName="sm:max-w-sm"
        title="Cancel this meeting?"
        description="The interview stays on the calendar marked as cancelled. You can reschedule it later from Edit."
        cancelLabel="Keep meeting"
        confirmLabel="Cancel meeting"
        variant="default"
        isPending={updateMutation.isPending}
        onConfirm={() => void handleCancelMeeting()}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Edit mode                                                          */
/* ------------------------------------------------------------------ */

function InterviewDetailEdit({
  interview,
  onCancel,
  onSaved,
}: {
  interview: InterviewRead;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const updateMutation = useUpdateInterviewMutation();

  const form = useForm<InterviewUpdateFormValues>({
    resolver: zodResolver(
      interviewUpdateFormSchema,
    ) as unknown as Resolver<InterviewUpdateFormValues>,
    defaultValues: {
      title: interview.title ?? "",
      status: interview.status,
      interview_type: interview.interview_type,
      scheduled_at: isoToDatetimeLocal(interview.scheduled_at),
      duration_minutes:
        interview.duration_minutes != null ? String(interview.duration_minutes) : "",
      location: interview.location ?? "",
      meeting_link: interview.meeting_link ?? "",
      feedback: interview.feedback ?? "",
      interviewer_user_uuids: (interview.interviewers ?? []).map((i) => i.uuid),
    },
    mode: "onSubmit",
  });

  const isPending = updateMutation.isPending;

  const onSubmit = async (values: InterviewUpdateFormValues) => {
    const data: InterviewUpdate = {
      title: values.title,
      status: values.status,
      interview_type: values.interview_type,
      scheduled_at: datetimeLocalToIso(values.scheduled_at),
      duration_minutes: values.duration_minutes ? Number(values.duration_minutes) : null,
      location: values.location || null,
      meeting_link: values.meeting_link || null,
      feedback: values.feedback || null,
      interviewer_user_uuids: values.interviewer_user_uuids,
    };
    try {
      await updateMutation.mutateAsync({ uuid: interview.uuid, data });
      showSuccessToast("Meeting updated.");
      onSaved();
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <>
      <DialogHeader className="border-b px-6 py-4 text-left">
        <DialogTitle className="text-base font-semibold">Edit meeting</DialogTitle>
        <DialogDescription className="text-xs">
          Changes save to{" "}
          {interview.candidate?.full_name
            ? `${interview.candidate.full_name}'s interview`
            : "this interview"}
          .
        </DialogDescription>
      </DialogHeader>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto px-6 py-5">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="e.g. Phone screen" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {INTERVIEW_STATUS_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="interview_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {INTERVIEW_TYPE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="scheduled_at"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Scheduled at</FormLabel>
                    <FormControl>
                      <ScheduledAtPicker value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="duration_minutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Duration (min)</FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="numeric" placeholder="e.g. 45" />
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
                <FormItem>
                  <FormLabel>Location</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Optional — office, yard, address" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="meeting_link"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Meeting link</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="https://…" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="interviewer_user_uuids"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Interviewers</FormLabel>
                  <FormControl>
                    <InterviewerSelector
                      value={field.value}
                      onChange={field.onChange}
                      knownInterviewers={interview.interviewers ?? []}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="feedback"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Feedback</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={3} placeholder="Notes after the meeting…" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="flex justify-end gap-2 border-t bg-muted/30 px-6 py-4">
            <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Saving…
                </>
              ) : (
                "Save changes"
              )}
            </Button>
          </div>
        </form>
      </Form>
    </>
  );
}
