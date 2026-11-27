import { z } from "zod";

import type { CrashTestCorrection, PostAccidentTestUpdate } from "@/shared/api/generated/models";

/** The server's 422 / 409 sentences (backend handoffs 03 and 41), mirrored on the client. */
export const RECORD_TEST_MESSAGES = {
  collectedMissing: "Enter when the test was collected.",
  future: "The collection time can’t be in the future.",
  beforeCrash: "The collection time is before the crash.",
  alcoholAfterStop: "After 8 hours an alcohol test isn’t given. Record why it wasn’t done.",
  lateReason:
    "The test was collected after its due time. Write down why it was late (at least 10 characters).",
  notDoneReason: "Write down why the test wasn’t done (at least 10 characters).",
  correctionReason: "Write down why the test is being corrected (at least 10 characters).",
} as const;

/** What the form knows about the test and the crash it belongs to. */
export interface RecordTestContext {
  now: Date;
  /** The crash moment; null when the crash has no time. */
  occurredAt: Date | null;
  kind: string;
  dueBy: Date | null;
  stopBy: Date | null;
  /** Reads `collected` (a wall time in the crash's zone) as an instant. */
  toInstant: (wall: string) => Date | null;
  /** A correction also needs why (handoff 41 item 9). */
  correcting?: boolean;
}

const MIN_REASON = 10;
const longEnough = (text: string) => text.trim().length >= MIN_REASON;

/** Past the due time (2 h alcohol, 32 h drugs): the late reason is asked for. */
export const isCollectedLate = (collected: Date | null, dueBy: Date | null): boolean =>
  Boolean(collected && dueBy && collected.getTime() > dueBy.getTime());

/**
 * Past the 8-hour stop an alcohol test can only be recorded as not done
 * (handoff 41 item 7; "Driver refused" stays, it is another fact).
 */
export const alcoholPastStop = (kind: string, stopBy: Date | null, now: Date): boolean =>
  kind === "alcohol" && Boolean(stopBy && now.getTime() > stopBy.getTime());

/**
 * "Record the test" / "Correct the test": done with the collection time (and
 * why it was late past the due time), not done with why, or "Driver refused".
 * `collected` is the `YYYY-MM-DDTHH:MM` wall time in the crash's zone.
 */
export const recordTestFormSchema = (context: RecordTestContext) =>
  z
    .object({
      status: z.enum(["done", "not_done", "refused"]),
      collected: z.string(),
      lateReason: z.string(),
      reason: z.string(),
      refusalNote: z.string(),
      correctionReason: z.string(),
    })
    .superRefine((values, ctx) => {
      const issue = (path: string, message: string) =>
        ctx.addIssue({ code: "custom", path: [path], message });
      if (values.status === "done") {
        const collected = values.collected ? context.toInstant(values.collected) : null;
        if (!collected) issue("collected", RECORD_TEST_MESSAGES.collectedMissing);
        else if (collected.getTime() > context.now.getTime())
          issue("collected", RECORD_TEST_MESSAGES.future);
        else if (context.occurredAt && collected.getTime() < context.occurredAt.getTime())
          issue("collected", RECORD_TEST_MESSAGES.beforeCrash);
        else if (
          context.kind === "alcohol" &&
          context.stopBy &&
          collected.getTime() > context.stopBy.getTime()
        )
          issue("collected", RECORD_TEST_MESSAGES.alcoholAfterStop);
        else if (isCollectedLate(collected, context.dueBy) && !longEnough(values.lateReason))
          issue("lateReason", RECORD_TEST_MESSAGES.lateReason);
      } else if (values.status === "not_done" && !longEnough(values.reason)) {
        issue("reason", RECORD_TEST_MESSAGES.notDoneReason);
      }
      if (context.correcting && !longEnough(values.correctionReason))
        issue("correctionReason", RECORD_TEST_MESSAGES.correctionReason);
    });

export type RecordTestFormValues = z.infer<ReturnType<typeof recordTestFormSchema>>;

export type RecordTestField = Exclude<keyof RecordTestFormValues, "status">;

/**
 * The PATCH body. The collection time goes out as an ISO instant read in the
 * crash's zone; the late reason only when it was late.
 */
export const toPostAccidentTestUpdate = (
  values: RecordTestFormValues,
  context: Pick<RecordTestContext, "toInstant" | "dueBy">,
): PostAccidentTestUpdate => {
  if (values.status === "refused") {
    const note = values.refusalNote.trim();
    return note ? { status: "refused", refusal_note: note } : { status: "refused" };
  }
  if (values.status === "not_done")
    return { status: "not_done", not_done_reason: values.reason.trim() };
  const collected = context.toInstant(values.collected);
  return {
    status: "done",
    collected_at: collected ? collected.toISOString() : null,
    ...(isCollectedLate(collected, context.dueBy) ? { late_reason: values.lateReason.trim() } : {}),
  };
};

/** The correction body (`POST …/correction`): a refusal is never corrected here. */
export const toCrashTestCorrection = (
  values: RecordTestFormValues,
  context: Pick<RecordTestContext, "toInstant" | "dueBy">,
): CrashTestCorrection => {
  const reason = values.correctionReason.trim();
  if (values.status === "done") {
    const body = toPostAccidentTestUpdate(values, context);
    return {
      status: "done",
      collected_at: body.collected_at,
      ...(body.late_reason ? { late_reason: body.late_reason } : {}),
      reason,
    };
  }
  return { status: "not_done", not_done_reason: values.reason.trim(), reason };
};

/**
 * Which field a server sentence belongs under (#7: errors inline, not as a
 * toast). Null for anything else — the dialog shows it above the buttons.
 */
export const recordTestErrorField = (message: string): RecordTestField | null => {
  const text = message.toLowerCase();
  if (text.includes("being corrected")) return "correctionReason";
  if (text.includes("why it was late")) return "lateReason";
  if (
    text.includes("alcohol test isn") ||
    text.includes("collection time") ||
    text.includes("collected_at")
  )
    return "collected";
  if (text.includes("wasn’t done") || text.includes("wasn't done")) return "reason";
  return null;
};

export const POST_ACCIDENT_TEST_KIND_LABELS: Record<string, string> = {
  alcohol: "Alcohol test",
  drug: "Drug test",
};

export const POST_ACCIDENT_TEST_STATUS_LABELS: Record<string, string> = {
  not_required: "Not required",
  watch_for_ticket: "Depends on a ticket",
  not_confirmed: "Ticket not confirmed",
  required: "Required",
  done: "Done",
  not_done_documented: "Not done · reason recorded",
};

/** A test that may be recorded now: required and not yet recorded. */
export const canRecordTest = (status: string): boolean => status === "required";
