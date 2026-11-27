"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { useMe } from "@/entities/user";
import type { OrientationFormRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DetailPageHeader,
  EditDateField,
  EditFieldRow,
  EditTextField,
  ScopedLink,
  SegmentedControl,
  showApiErrorToast,
  showInfoToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { IconAlertTriangle } from "@/shared/ui/icons";

import { useCandidateHiringCaseQuery } from "../../hooks/use-candidate-hiring-case-query";
import {
  useOrientationFormQuery,
  useSaveOrientationResult,
} from "../../hooks/use-orientation-result";
import {
  MAX_FOLLOW_UPS,
  ORIENTATION_RESULT_OPTIONS,
  PICK_CUSTOM_DATE,
  PICK_DATE_LATER,
  defaultFollowUpDue,
  firstName,
  missingRequiredTopics,
  orientationDefaults,
  orientationResultSchema,
  orientationSaveErrors,
  suggestNextSlots,
  toOrientationRequest,
  type OrientationResultKind,
  type OrientationResultValues,
} from "../../lib/orientation-result";
import {
  CarryOverNote,
  FieldError,
  FollowUps,
  InstructorChips,
  RecordsList,
  RescheduleChoices,
  SectionTitle,
  SignOff,
  TopicsList,
  type InstructorOption,
} from "./orientation-sections";

export interface RecordOrientationPageProps {
  candidateUuid: string;
  eventUuid: string;
  /** The candidate page's Pipeline tab — the back arrow, Cancel, and where a save lands. */
  backHref: string;
  /** The candidate page's PEV tab — the Previous employer answers row's chevron. */
  pevHref: string;
}

/**
 * "Record orientation" (Figma 5619:85772 Completed, 5663:80366 No-show;
 * docs/guides/hr/08): a full page under the candidate, opened from the
 * orientation step's "Record result" / "Edit result" / "View result". Reads
 * `GET /hr/hiring/events/{uuid}/orientation-result`; saves with `POST` (each
 * save a new version), then returns to the candidate's Pipeline tab.
 */
export function RecordOrientationPage({
  candidateUuid,
  eventUuid,
  backHref,
  pevHref,
}: RecordOrientationPageProps) {
  const query = useOrientationFormQuery(eventUuid);
  const hiringCase = useCandidateHiringCaseQuery(candidateUuid);
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      <DetailPageHeader title="Record orientation" backHref={backHref} />
      {!canRead ? (
        <PageNote>You don&apos;t have access to this candidate&apos;s hiring case.</PageNote>
      ) : query.isPending || hiringCase.isPending ? (
        <div className="mx-auto w-full max-w-[848px] p-4">
          <DetailSkeleton rows={8} />
        </div>
      ) : query.isError ? (
        <PageNote>The orientation couldn&apos;t be loaded.</PageNote>
      ) : (
        <OrientationForm
          key={`${query.data.latest?.uuid ?? "new"}`}
          data={query.data}
          caseReadOnly={Boolean(hiringCase.data?.read_only)}
          candidateUuid={candidateUuid}
          eventUuid={eventUuid}
          backHref={backHref}
          pevHref={pevHref}
        />
      )}
    </div>
  );
}

const PageNote = ({ children }: { children: React.ReactNode }) => (
  <div className="flex h-64 items-center justify-center px-4 text-center text-sm/5 font-medium text-label-tertiary">
    {children}
  </div>
);

/** Why the page shows the result without letting it change, or null when it can be saved. */
const readOnlyReason = (
  data: OrientationFormRead,
  canUpdate: boolean,
  caseReadOnly: boolean,
): string | null => {
  if (caseReadOnly) return "This hiring case is closed, so the result can't be changed.";
  if (!canUpdate) return "You can view this result but not change it.";
  if (data.event.state === "cancelled" || data.event.state === "rescheduled") {
    return "This session was cancelled or a next session is booked. Record the result there.";
  }
  return null;
};

function OrientationForm({
  data,
  caseReadOnly,
  candidateUuid,
  eventUuid,
  backHref,
  pevHref,
}: {
  data: OrientationFormRead;
  caseReadOnly: boolean;
  candidateUuid: string;
  eventUuid: string;
  backHref: string;
  pevHref: string;
}) {
  const router = useScopedRouter();
  const { user } = useMe();
  const canUpdate = useCan(PERMISSIONS.HIRING_CASE_UPDATE);
  const save = useSaveOrientationResult(candidateUuid, eventUuid);
  const lockedReason = readOnlyReason(data, canUpdate, caseReadOnly);
  const disabled = lockedReason !== null || save.isPending;

  const form = useForm<OrientationResultValues>({
    resolver: zodResolver(orientationResultSchema),
    defaultValues: orientationDefaults(data, user?.uuid),
  });
  const values = form.watch();
  const { errors } = form.formState;
  const set = <K extends keyof OrientationResultValues>(
    key: K,
    value: OrientationResultValues[K],
  ) =>
    form.setValue(key, value as never, {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    });

  const [followUpDraft, setFollowUpDraft] = useState("");
  const [saveErrors, setSaveErrors] = useState<{ message: string; errors: string[] } | null>(null);
  const [missing, setMissing] = useState<Set<string>>(() => new Set());
  const errorBoxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (saveErrors) errorBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [saveErrors]);
  // "You" is the default instructor — once the session's user is known.
  useEffect(() => {
    if (user?.uuid && !form.getValues("instructor_user_uuid")) {
      form.setValue("instructor_user_uuid", user.uuid);
    }
  }, [user?.uuid, form]);

  const driverFirst = firstName(data.driver.name);
  const carriedOver = data.carried_over ?? [];
  const eventZone = data.event.timezone;
  const slots = useMemo(
    () => suggestNextSlots(data.event.scheduled_at, eventZone),
    [data.event.scheduled_at, eventZone],
  );

  const instructorOptions = useMemo<InstructorOption[]>(() => {
    const options: InstructorOption[] = [];
    const add = (uuid: string | undefined, label: string) => {
      if (uuid && !options.some((o) => o.uuid === uuid)) options.push({ uuid, label });
    };
    const meUuid = user?.uuid;
    for (const staff of data.event.staff ?? []) {
      if (staff.uuid !== meUuid) add(staff.uuid, staff.full_name);
    }
    const saved = data.latest?.instructor;
    if (saved && saved.uuid !== meUuid) add(saved.uuid, saved.full_name);
    add(meUuid, "You");
    return options;
  }, [data.event.staff, data.latest?.instructor, user?.uuid]);

  const result = values.result;
  const showSession = result !== "no_show";
  const showNextSession = result !== "completed";
  // Partly completed: the required topics left unchecked go to the next session.
  const carryOverLabels =
    result === "partial"
      ? missingRequiredTopics(data.topics, values.topics, carriedOver).map(
          (key) => data.topics.find((t) => t.key === key)?.label ?? key,
        )
      : [];

  const addFollowUp = () => {
    const label = followUpDraft.trim();
    if (!label || values.follow_ups.length >= MAX_FOLLOW_UPS) return;
    set("follow_ups", [...values.follow_ups, { label, due_on: defaultFollowUpDue() }]);
    setFollowUpDraft("");
  };

  const submit = form.handleSubmit(async (formValues) => {
    // Text left in the follow-up box is saved with the rest, not dropped.
    const draft = followUpDraft.trim();
    const withDraft =
      draft && formValues.result !== "no_show" && formValues.follow_ups.length < MAX_FOLLOW_UPS
        ? {
            ...formValues,
            follow_ups: [...formValues.follow_ups, { label: draft, due_on: defaultFollowUpDue() }],
          }
        : formValues;
    setSaveErrors(null);
    setMissing(new Set());
    try {
      const response = await save.mutateAsync(toOrientationRequest(withDraft, data.topics));
      const messages = response.messages ?? [];
      if (messages.length > 0) showInfoToast("Orientation result saved.", messages.join(" "));
      else showSuccessToast("Orientation result saved.");
      router.push(backHref);
    } catch (error) {
      const refused = orientationSaveErrors(error);
      if (refused) {
        setSaveErrors(refused);
        if (withDraft.result === "completed") {
          setMissing(new Set(missingRequiredTopics(data.topics, withDraft.topics, carriedOver)));
        }
        return;
      }
      showApiErrorToast(error, "Couldn't save the orientation result.");
    }
  });

  const latest = data.latest ?? null;
  const sentPending =
    latest?.driver_sign_mode === "send" &&
    !latest.driver_ack_at &&
    latest.signature_status !== "voided";

  return (
    <Form {...form}>
      <form
        onSubmit={(event) => void submit(event)}
        aria-label="Record orientation"
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-4"
      >
        <div className="mx-auto flex w-full max-w-[848px] flex-col">
          <div className="rounded-2xl border border-line bg-surface-card px-4 py-6 sm:px-6">
            <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4">
              <SegmentedControl<OrientationResultKind>
                size="md"
                ariaLabel="Result"
                value={result}
                onValueChange={(next) => {
                  if (!disabled) set("result", next);
                }}
                options={ORIENTATION_RESULT_OPTIONS}
                className="self-start"
              />

              {latest ? (
                <p className="text-xs/4.5 font-medium text-label-secondary">
                  {`Version ${latest.version} · ${latest.result_label}`}
                  {latest.created_at ? ` · saved ${formatDateTime(latest.created_at)}` : ""}
                  {latest.instructor ? ` · ${latest.instructor.full_name}` : ""}
                  {lockedReason === null ? ". Saving again keeps it as a new version." : "."}
                  {lockedReason === null && sentPending
                    ? ` The copy sent to ${driverFirst} to sign is voided.`
                    : ""}
                </p>
              ) : null}

              {lockedReason ? (
                <p className="rounded-xl border border-line bg-surface px-3 py-2 text-sm/5 font-medium text-label-secondary">
                  {lockedReason}
                </p>
              ) : null}

              {saveErrors ? (
                <div
                  ref={errorBoxRef}
                  role="alert"
                  className="flex flex-col gap-1.5 rounded-xl border border-accent-red bg-surface p-3"
                >
                  <p className="flex items-center gap-1.5 text-sm/5 font-semibold text-accent-red">
                    <IconAlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                    Before you can save
                  </p>
                  <p className="text-xs/4.5 font-medium text-label-secondary">
                    {saveErrors.message}
                  </p>
                  <ul className="list-disc pl-5 text-sm/5 font-medium text-label">
                    {saveErrors.errors.map((message) => (
                      <li key={message}>{message}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {showSession ? (
                <>
                  <section className="flex flex-col gap-2">
                    <SectionTitle>Session</SectionTitle>
                    <EditFieldRow>
                      <EditDateField
                        control={form.control}
                        name="session_date"
                        label="Date"
                        disabled={disabled}
                      />
                      <EditTextField
                        control={form.control}
                        name="hours"
                        label="Hours"
                        placeholder="3.5"
                        inputMode="decimal"
                        sanitize={(raw) => raw.replace(/[^\d.]/g, "")}
                        disabled={disabled}
                      />
                    </EditFieldRow>
                    <EditTextField
                      control={form.control}
                      name="location"
                      label="Location"
                      disabled={disabled}
                    />
                    <InstructorChips
                      options={instructorOptions}
                      value={values.instructor_user_uuid}
                      onChange={(uuid) => set("instructor_user_uuid", uuid)}
                      disabled={disabled}
                    />
                    <FieldError message={errors.instructor_user_uuid?.message} />
                  </section>

                  <section className="flex flex-col gap-2">
                    <SectionTitle>Records reviewed with the driver</SectionTitle>
                    <RecordsList
                      records={data.records ?? []}
                      value={values.records_reviewed}
                      onChange={(kind, reviewed) =>
                        set("records_reviewed", { ...values.records_reviewed, [kind]: reviewed })
                      }
                      pevHref={pevHref}
                      disabled={disabled}
                    />
                  </section>

                  <section className="flex flex-col gap-2">
                    <SectionTitle>Topics covered</SectionTitle>
                    <TopicsList
                      topics={data.topics}
                      carriedOver={carriedOver}
                      value={values.topics}
                      onChange={(key, patch) =>
                        set(
                          "topics",
                          values.topics.map((t) => (t.key === key ? { ...t, ...patch } : t)),
                        )
                      }
                      missing={missing}
                      disabled={disabled}
                    />
                    <FieldError message={errors.topics?.message} />
                  </section>

                  <section className="flex flex-col gap-2">
                    <SectionTitle>Pre-Load Follow-ups</SectionTitle>
                    <FollowUps
                      items={values.follow_ups}
                      draft={followUpDraft}
                      onDraftChange={setFollowUpDraft}
                      onAdd={addFollowUp}
                      onRemove={(index) =>
                        set(
                          "follow_ups",
                          values.follow_ups.filter((_, i) => i !== index),
                        )
                      }
                      canAdd={values.follow_ups.length < MAX_FOLLOW_UPS}
                      disabled={disabled}
                    />
                    <FieldError message={errors.follow_ups?.message} />
                  </section>
                </>
              ) : null}

              {result === "completed" ? (
                <section className="flex flex-col gap-2">
                  <SectionTitle>Sign-off</SectionTitle>
                  <SignOff
                    driverName={data.driver.name}
                    sendAvailable={data.send_to_sign?.available === true}
                    sendReason={data.send_to_sign?.reason ?? null}
                    mode={values.driver_sign_mode}
                    onModeChange={(mode) => set("driver_sign_mode", mode)}
                    typedName={values.driver_typed_name}
                    onTypedNameChange={(name) => set("driver_typed_name", name)}
                    confirmed={values.driver_confirmed}
                    onConfirmedChange={(confirmed) => set("driver_confirmed", confirmed)}
                    errors={{
                      mode: errors.driver_sign_mode?.message,
                      typedName: errors.driver_typed_name?.message,
                      confirmed: errors.driver_confirmed?.message,
                    }}
                    disabled={disabled}
                  />
                </section>
              ) : null}

              {showNextSession ? (
                <section className="flex flex-col gap-2">
                  <SectionTitle>
                    {result === "no_show" ? "Reschedule" : "Next session"}
                  </SectionTitle>
                  {result === "partial" ? <CarryOverNote labels={carryOverLabels} /> : null}
                  <RescheduleChoices
                    slots={slots}
                    timeZone={eventZone}
                    laterValue={PICK_DATE_LATER}
                    customValue={PICK_CUSTOM_DATE}
                    value={values.next_session}
                    onChange={(next) => set("next_session", next)}
                    customLocal={values.next_session_custom}
                    onCustomChange={(local) => set("next_session_custom", local)}
                    customError={errors.next_session_custom?.message}
                    note={
                      result === "no_show"
                        ? `${driverFirst} gets a text when a new date is booked. A second no-show adds a task to decide whether to close the application.`
                        : `${driverFirst} gets a text when the next session is booked.`
                    }
                    disabled={disabled}
                  />
                  <FieldError message={errors.next_session?.message} />
                </section>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 py-4">
            <Button asChild variant="outline" className="h-10 w-[100px] rounded-xl">
              <ScopedLink href={backHref}>{lockedReason ? "Back" : "Cancel"}</ScopedLink>
            </Button>
            {lockedReason ? null : (
              <Button type="submit" disabled={save.isPending} className="h-10 w-[100px] rounded-xl">
                {save.isPending ? "Saving…" : "Save result"}
              </Button>
            )}
          </div>
        </div>
      </form>
    </Form>
  );
}
