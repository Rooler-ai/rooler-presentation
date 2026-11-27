import type {
  CrashDetail,
  CrashTicketCheck,
  PostAccidentTestRead,
} from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

import { driverCitedLabel, formatCrashTime, type CrashZone } from "./crash-format";
import { POST_ACCIDENT_TEST_STATUS_LABELS } from "./record-test-form";

/*
 * The Post-accident test panel's words (FRONTEND-322 #6, #15–#18, backend
 * handoff 41): the test rows, who recorded and corrected them, the ticket
 * question per driver, when the ticket was issued, the second driver's duty
 * and the driver checks. Times go through `formatCrashTime` (the crash's zone).
 */

/** Why a test (or a page) is required — `required_reason` / `test_reason` codes in words. */
export const TEST_REASON_TEXT: Record<string, string> = {
  fatality: "Someone died",
  injury_cited: "Someone was treated away from the scene and the driver was ticketed",
  towaway_cited: "A vehicle was towed and the driver was ticketed",
  ticket_unknown: "The ticket isn’t known yet, so a test may be required",
};

/** A reason code as words; an unknown code in sentence case, never raw snake_case. */
export const testReasonText = (code: string | null | undefined): string | null => {
  const key = code?.trim();
  if (!key) return null;
  return TEST_REASON_TEXT[key] ?? capitalize(key.replace(/_/g, " "));
};

/** What a test whose outcome sits in the restricted record shows (handoff 41 item 8). */
export const DER_RECORD_LINE = "Not done · the designated employer representative has the record";

const sameInstant = (a: string | null | undefined, b: string | null | undefined): boolean =>
  Boolean(a && b) && new Date(a as string).getTime() === new Date(b as string).getTime();

/**
 * A test row's status line, in the crash's zone: "Required · due 9:00 AM CST ·
 * stop trying 3:00 PM CST" until it is collected ("stop trying" only when it
 * differs from the due time — a drug test's doesn't), then "Done · collected …
 * · on time". A test that isn't required shows no times.
 */
export const crashTestLine = (
  test: Pick<
    PostAccidentTestRead,
    "status" | "collected_at" | "on_time" | "due_by" | "stop_by" | "der_has_record"
  >,
  zone: CrashZone | null | undefined,
  now: Date = new Date(),
): string => {
  if (test.der_has_record) return DER_RECORD_LINE;
  const label =
    POST_ACCIDENT_TEST_STATUS_LABELS[test.status] ?? capitalize(test.status.replace(/_/g, " "));
  if (test.status === "not_required" || test.status === "not_done_documented") return label;
  const at = (value: string | null | undefined) => formatCrashTime(value, zone, { now });
  const collected = at(test.collected_at);
  const due = !collected ? at(test.due_by) : null;
  const stop = !collected && !sameInstant(test.stop_by, test.due_by) ? at(test.stop_by) : null;
  return [
    label,
    collected ? `collected ${collected}` : null,
    collected && test.on_time === true
      ? "on time"
      : collected && test.on_time === false
        ? "late"
        : null,
    due ? `due ${due}` : null,
    stop ? `stop trying ${stop}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
};

/**
 * Who recorded the test and when, and its last correction:
 * ["Recorded by Rachel Kim · Nov 24, 9:15 AM CST", "Corrected by Mike Torres · … · Wrong time typed"].
 */
export const crashTestAuditLines = (
  test: Pick<
    PostAccidentTestRead,
    "recorded_by" | "recorded_at" | "corrected_by" | "corrected_at" | "correction_reason"
  >,
  zone: CrashZone | null | undefined,
  now: Date = new Date(),
): string[] => {
  const lines: string[] = [];
  const recordedBy = test.recorded_by?.name?.trim();
  const recordedAt = formatCrashTime(test.recorded_at, zone, { now });
  if (recordedBy || recordedAt)
    lines.push(
      ["Recorded", recordedBy ? `by ${recordedBy}` : null].filter(Boolean).join(" ") +
        (recordedAt ? ` · ${recordedAt}` : ""),
    );
  const correctedBy = test.corrected_by?.name?.trim();
  const correctedAt = formatCrashTime(test.corrected_at, zone, { now });
  if (correctedBy || correctedAt)
    lines.push(
      [
        ["Corrected", correctedBy ? `by ${correctedBy}` : null].filter(Boolean).join(" "),
        correctedAt,
        test.correction_reason?.trim() || null,
      ]
        .filter(Boolean)
        .join(" · "),
    );
  return lines;
};

/** A recorded test may be corrected (handoff 41 item 9) — never a refusal (409, the DER corrects it). */
export const canCorrectTest = (
  test: Pick<PostAccidentTestRead, "status" | "der_has_record">,
): boolean =>
  !test.der_has_record && (test.status === "done" || test.status === "not_done_documented");

/** The driver as the page names them: by first name, else "the driver". */
const firstName = (name: string | null | undefined, fallback = "the driver"): string =>
  name?.trim().split(/\s+/)[0] || fallback;

/** One ticket question — a team crash has one per driver (handoff 41 item 16). */
export interface TicketDriver {
  key: "driver" | "second";
  /** Sent as `driver_uuid` for the second driver; the crash's driver goes without it. */
  driverUuid: string | null;
  question: string;
  cited: string | null;
  citedAt: string | null;
  citedWithin8h: string | null;
}

/**
 * The ticket questions: "Was Aziz ticketed?" for the crash's driver and, on a
 * team crash, the second driver. On an incident that isn't recordable the
 * answer doesn't decide a test (#15): "Was the driver ticketed? (for the record)".
 */
export const ticketDrivers = (
  crash: Pick<
    CrashDetail,
    | "driver"
    | "second_driver"
    | "recordable"
    | "driver_cited"
    | "cited_at"
    | "cited_within_8h"
    | "second_driver_cited"
    | "second_driver_cited_at"
    | "second_driver_cited_within_8h"
  >,
): TicketDriver[] => {
  const team = Boolean(crash.second_driver);
  const forRecord = crash.recordable === false;
  const question = (name: string | null | undefined) => {
    if (forRecord && !team) return "Was the driver ticketed? (for the record)";
    const ask = `Was ${firstName(name, team ? "the driver" : "our driver")} ticketed?`;
    return forRecord ? `${ask} (for the record)` : ask;
  };
  const drivers: TicketDriver[] = [
    {
      key: "driver",
      driverUuid: null,
      question: question(crash.driver?.full_name),
      cited: crash.driver_cited ?? null,
      citedAt: crash.cited_at ?? null,
      citedWithin8h: crash.cited_within_8h ?? null,
    },
  ];
  if (crash.second_driver)
    drivers.push({
      key: "second",
      driverUuid: crash.second_driver.uuid,
      question: question(crash.second_driver.full_name),
      cited: crash.second_driver_cited ?? null,
      citedAt: crash.second_driver_cited_at ?? null,
      citedWithin8h: crash.second_driver_cited_within_8h ?? null,
    });
  return drivers;
};

/**
 * When a "Yes" ticket was issued, for the line under the question: "ticket
 * issued 10:05 AM CST", "within 8 hours of the crash", "more than 8 hours after
 * the crash", "not sure when". Null for a "No" or an unanswered question.
 */
export const ticketIssuedText = (
  driver: Pick<TicketDriver, "cited" | "citedAt" | "citedWithin8h">,
  zone: CrashZone | null | undefined,
  now: Date = new Date(),
): string | null => {
  if (driver.cited !== "yes") return null;
  const at = formatCrashTime(driver.citedAt, zone, { now });
  if (at) return `ticket issued ${at}`;
  if (driver.citedWithin8h === "yes") return "within 8 hours of the crash";
  if (driver.citedWithin8h === "no") return "more than 8 hours after the crash";
  if (driver.citedWithin8h === "unknown") return "not sure when";
  return null;
};

/** The second driver's line once the server's question is answered. */
export const SECOND_DRIVER_DUTY_LABELS: Record<string, string> = {
  driving: "Driving",
  on_duty: "On duty",
  sleeper_berth: "Sleeper berth",
  off_duty: "Off duty",
};

/** "Salah at the crash: Sleeper berth · not tested" — null until answered. */
export const secondDriverDutyLine = (
  crash: Pick<CrashDetail, "second_driver" | "second_driver_duty">,
): string | null => {
  const duty = crash.second_driver_duty?.trim();
  if (!duty || !crash.second_driver) return null;
  const tested = duty === "driving" || duty === "on_duty";
  return `${firstName(crash.second_driver.full_name, "The second driver")} at the crash: ${
    SECOND_DRIVER_DUTY_LABELS[duty] ?? capitalize(duty.replace(/_/g, " "))
  }${tested ? "" : " · not tested"}`;
};

const CHECK_STATUS: Record<string, string> = {
  scheduled: "Scheduled",
  sent: "Sent",
  queued: "Sent",
  skipped: "Not sent",
  failed: "Failed",
  not_needed: "Not needed: the ticket was answered first",
  not_sent: "Not sent",
};

const CHECK_REASON: Record<string, string> = {
  no_phone: "no phone number on file",
  sms_opt_out: "the driver opted out of texts",
};

/**
 * The driver checks (handoff 42 `ticket_checks`): "2-hour text · Sent 5:40 AM
 * CST · Reply: “NOT YET”", "6-hour text · Scheduled 9:40 AM CST",
 * "2-hour text · Not sent 5:40 AM CST · no phone number on file".
 */
export const ticketCheckLine = (
  check: CrashTicketCheck,
  zone: CrashZone | null | undefined,
  now: Date = new Date(),
): string => {
  const status = CHECK_STATUS[check.status] ?? capitalize(check.status.replace(/_/g, " "));
  const at = check.status === "not_needed" ? null : formatCrashTime(check.at, zone, { now });
  const reason = check.reason?.trim()
    ? (CHECK_REASON[check.reason.trim()] ?? check.reason.trim().replace(/_/g, " "))
    : null;
  const reply = check.reply?.trim() ? `Reply: “${check.reply.trim()}”` : null;
  return [`${check.hour}-hour text`, at ? `${status} ${at}` : status, reason, reply]
    .filter(Boolean)
    .join(" · ");
};

/** Above the checks: "Rooler texts Salah 2 and 6 hours after the crash to ask about a ticket." */
export const ticketChecksIntro = (driverName: string | null | undefined): string =>
  `Rooler texts ${firstName(driverName)} 2 and 6 hours after the crash to ask about a ticket.`;

/** "Not known yet" / "Yes" / "No" with the issue time — the second driver's answer line. */
export const secondDriverAnswerLine = (
  driver: Pick<TicketDriver, "cited" | "citedAt" | "citedWithin8h">,
  zone: CrashZone | null | undefined,
  now: Date = new Date(),
): string =>
  [driverCitedLabel(driver.cited), ticketIssuedText(driver, zone, now)].filter(Boolean).join(" · ");

const HOUR_MS = 3_600_000;

/**
 * Next action while the ticket is still unknown and a window runs (#18):
 * "Find out whether Salah was ticketed. The alcohol window closes at 9:00 AM CST",
 * then the drug window once the alcohol one has passed. Null once the ticket
 * is answered, when the server isn't waiting on it, or after both windows.
 */
export const ticketUnknownAction = (
  crash: Pick<
    CrashDetail,
    | "driver"
    | "driver_cited"
    | "tests"
    | "occurred_at"
    | "post_accident_tests"
    | "timezone"
    | "timezone_abbr"
  >,
  now: Date = new Date(),
): string | null => {
  if (crash.driver_cited === "yes" || crash.driver_cited === "no") return null;
  if (crash.tests?.state !== "watch_for_ticket") return null;
  const occurred = crash.occurred_at ? new Date(crash.occurred_at).getTime() : NaN;
  const closesAt = (kind: string, hours: number): number => {
    const test = (crash.post_accident_tests ?? []).find((t) => t.kind === kind && t.stop_by);
    if (test?.stop_by) return new Date(test.stop_by).getTime();
    return Number.isNaN(occurred) ? NaN : occurred + hours * HOUR_MS;
  };
  const who = firstName(crash.driver?.full_name);
  for (const [kind, hours, word] of [
    ["alcohol", 8, "alcohol"],
    ["drug", 32, "drug"],
  ] as const) {
    const at = closesAt(kind, hours);
    if (!Number.isNaN(at) && at > now.getTime())
      return `Find out whether ${who} was ticketed. The ${word} window closes at ${formatCrashTime(new Date(at), crash, { now })}`;
  }
  return null;
};
