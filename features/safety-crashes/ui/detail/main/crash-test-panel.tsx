"use client";

import { useState } from "react";

import { SafetyMainPanel, SafetyToneChip } from "@/entities/safety";
import type {
  CrashDetail,
  CrashSecondDriverDutyDutyStatus,
  PostAccidentTestRead,
  TicketAnswer,
  TicketAnswerCitedWithin8h,
  TicketAnswerDriverCited,
} from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";

import {
  useAnswerCrashTicketMutation,
  useAnswerSecondDriverDutyMutation,
} from "../../../hooks/use-crash-mutations";
import { useCrashPermissions } from "../../../hooks/use-crash-permissions";
import {
  crashTimeZone,
  crashZoneLabel,
  fromZoneWallTime,
  testsStateTone,
  toZoneWallTime,
} from "../../../lib/crash-format";
import { postAccidentTestTitle, ticketAnswerLine } from "../../../lib/crash-main";
import {
  DER_RECORD_LINE,
  SECOND_DRIVER_DUTY_LABELS,
  canCorrectTest,
  crashTestAuditLines,
  crashTestLine,
  secondDriverAnswerLine,
  secondDriverDutyLine,
  testReasonText,
  ticketCheckLine,
  ticketChecksIntro,
  ticketDrivers,
  ticketIssuedText,
  type TicketDriver,
} from "../../../lib/crash-tests";
import { canRecordTest } from "../../../lib/record-test-form";
import { CrashZonedDateTimeField } from "../crash-zoned-date-time-field";
import { RecordTestDialog } from "../record-test-dialog";

/** The panel's 36px outline buttons (Figma 6163:97364). */
const BUTTON = "h-9 rounded-xl border-line bg-surface px-3 shadow-none";

const TICKET_ANSWERS = [
  ["yes", "Yes, a moving violation"],
  ["no", "No"],
] as const satisfies readonly (readonly [TicketAnswerDriverCited, string])[];

const WITHIN_8H_ANSWERS = [
  ["yes", "Yes"],
  ["no", "No"],
  ["unknown", "Not sure"],
] as const satisfies readonly (readonly [NonNullable<TicketAnswerCitedWithin8h>, string])[];

const DUTY_ANSWERS = (
  [
    "driving",
    "on_duty",
    "sleeper_berth",
    "off_duty",
  ] as const satisfies readonly CrashSecondDriverDutyDutyStatus[]
).map((value) => [value, SECOND_DRIVER_DUTY_LABELS[value] ?? value] as const);

const CITED_BEFORE_CRASH = "When the ticket was issued can’t be before the crash.";
const CITED_IN_FUTURE = "When the ticket was issued can’t be in the future.";

/**
 * "Post-accident test" (Figma 6159:96806): the server's answer as the chip
 * (`tests.label`, coloured by `tests.state`) and its line; on a team crash
 * after a death, whether the second driver was on duty (`second_driver_question`,
 * before his tests exist); a row per test record — kind · driver, where it
 * stands in the crash's zone, why it's required in words, who recorded and
 * corrected it, Record the test / Correct — then a ticket box per driver with
 * when the ticket was issued and the 2- and 6-hour driver texts. Recording,
 * correcting, the duty and the ticket need `drug_test:order` or the DER role.
 * Results never reach this API.
 */
export function CrashTestPanel({
  crash,
  ticketId,
  onRecord,
}: {
  crash: CrashDetail;
  /** The ticket box's anchor, for the urgent items' "Record the ticket". */
  ticketId: string;
  onRecord: (test: PostAccidentTestRead) => void;
}) {
  const { canRecordTests } = useCrashPermissions();
  const [correcting, setCorrecting] = useState<PostAccidentTestRead | null>(null);
  const tests = crash.post_accident_tests ?? [];
  const drivers = ticketDrivers(crash);

  return (
    <SafetyMainPanel
      name="safety-crash-tests"
      title="Post-accident test"
      chip={
        crash.tests?.label ? (
          <SafetyToneChip label={crash.tests.label} tone={testsStateTone(crash.tests.state)} />
        ) : null
      }
    >
      <div className="flex flex-col gap-2">
        {crash.tests?.line ? (
          <p className="text-sm/5 font-medium text-label">{crash.tests.line}</p>
        ) : null}

        <SecondDriverDuty crash={crash} canAnswer={canRecordTests} />

        {tests.length > 0 ? (
          <ul className="flex flex-col">
            {tests.map((test) => (
              <TestRow
                key={test.uuid}
                crash={crash}
                test={test}
                onRecord={
                  canRecordTests &&
                  !test.collected_at &&
                  (canRecordTest(test.status) || test.reason_needed)
                    ? () => onRecord(test)
                    : undefined
                }
                onCorrect={
                  canRecordTests && canCorrectTest(test) ? () => setCorrecting(test) : undefined
                }
              />
            ))}
          </ul>
        ) : null}

        {drivers.map((driver, index) => (
          <TicketBox
            key={driver.key}
            id={index === 0 ? ticketId : undefined}
            crash={crash}
            driver={driver}
            canAnswer={canRecordTests}
          />
        ))}
      </div>

      <RecordTestDialog
        crashUuid={crash.uuid}
        test={correcting}
        mode="correct"
        onOpenChange={(open) => {
          if (!open) setCorrecting(null);
        }}
      />
    </SafetyMainPanel>
  );
}

/** One test record, a hairline above it (Figma 6163:97373). */
function TestRow({
  crash,
  test,
  onRecord,
  onCorrect,
}: {
  crash: CrashDetail;
  test: PostAccidentTestRead;
  onRecord?: () => void;
  onCorrect?: () => void;
}) {
  const line = crashTestLine(test, crash);
  const required = test.status !== "not_required";
  const reason = required ? testReasonText(test.required_reason) : null;
  const notDone = test.not_done_reason?.trim();
  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-line py-2 font-medium">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm/5 text-label">{postAccidentTestTitle(test)}</span>
        <span className="text-xs/4 text-label-secondary">{line}</span>
        {reason ? <span className="text-xs/4 text-label-secondary">{reason}</span> : null}
        {notDone && line !== DER_RECORD_LINE && !test.der_has_record ? (
          <span className="text-xs/4 text-label">{notDone}</span>
        ) : null}
        {test.late_reason?.trim() ? (
          <span className="text-xs/4 text-label">Why it was late: {test.late_reason.trim()}</span>
        ) : null}
        {test.reason_needed ? (
          <span className="text-xs/4 text-accent-red">
            Past the stop time: record why it wasn’t done.
          </span>
        ) : null}
        {crashTestAuditLines(test, crash).map((audit) => (
          <span key={audit} className="text-xs/4 text-label-tertiary">
            {audit}
          </span>
        ))}
      </div>
      {onRecord ? (
        <Button type="button" variant="outline" className={BUTTON} onClick={onRecord}>
          Record the test
        </Button>
      ) : onCorrect ? (
        <Button type="button" variant="outline" className={BUTTON} onClick={onCorrect}>
          Correct
        </Button>
      ) : null}
    </li>
  );
}

/**
 * A team crash after a death (handoff 41 item 16): the server's question —
 * "Was {name} driving or on duty at the time of the crash? …" — with four
 * answers, before the second driver's tests exist; once answered, one line.
 */
function SecondDriverDuty({ crash, canAnswer }: { crash: CrashDetail; canAnswer: boolean }) {
  const duty = useAnswerSecondDriverDutyMutation(crash.uuid);
  const question = crash.second_driver_question?.trim();
  const answered = secondDriverDutyLine(crash);

  if (!question) {
    return answered ? (
      <p className="text-xs/4 font-medium text-label-secondary">{answered}</p>
    ) : null;
  }
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-accent-red/40 bg-accent-red/5 p-3 font-medium">
      <p className="text-sm/5 text-label">{question}</p>
      {canAnswer ? (
        <div className="flex flex-wrap gap-2">
          {DUTY_ANSWERS.map(([value, label]) => (
            <Button
              key={value}
              type="button"
              variant="outline"
              className={cn(BUTTON, "text-label")}
              disabled={duty.isPending}
              onClick={() =>
                duty.mutate(
                  { duty_status: value },
                  { onError: (error) => showApiErrorToast(error, "Couldn't save the answer.") },
                )
              }
            >
              {duty.isPending && duty.variables?.duty_status === value ? (
                <Spinner className="size-4" />
              ) : null}
              {label}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * "Was Terrell ticketed?" on the card background (Figma 6163:97339) — one per
 * driver on a team crash. "Yes" on a recordable crash asks when the ticket was
 * issued (a time on the crash's clock, or "Within 8 hours of the crash? Yes /
 * No / Not sure") and sends it with the answer in one request (#17); the
 * crash's driver also lists the 2- and 6-hour texts and their replies (#18).
 */
function TicketBox({
  crash,
  driver,
  id,
  canAnswer,
}: {
  crash: CrashDetail;
  driver: TicketDriver;
  id?: string;
  canAnswer: boolean;
}) {
  const answer = useAnswerCrashTicketMutation(crash.uuid);
  const [askingWhen, setAskingWhen] = useState(false);
  const [citedWall, setCitedWall] = useState("");
  const [whenError, setWhenError] = useState<string | null>(null);
  const timeZone = crashTimeZone(crash);
  const recordable = crash.recordable !== false;

  const send = (body: Omit<TicketAnswer, "driver_uuid">, inline = false) =>
    answer.mutate(
      { ...body, ...(driver.driverUuid ? { driver_uuid: driver.driverUuid } : {}) },
      {
        onSuccess: () => {
          setAskingWhen(false);
          setCitedWall("");
          setWhenError(null);
        },
        onError: (error) =>
          inline
            ? setWhenError(getApiErrorMessage(error, "Couldn't record the ticket."))
            : showApiErrorToast(error, "Couldn't record the ticket."),
      },
    );

  const saveWhen = () => {
    const at = fromZoneWallTime(citedWall, timeZone);
    if (!at) return setWhenError("Enter when the ticket was issued.");
    const occurred = crash.occurred_at ? new Date(crash.occurred_at) : null;
    if (occurred && at < occurred) return setWhenError(CITED_BEFORE_CRASH);
    if (at > new Date()) return setWhenError(CITED_IN_FUTURE);
    send({ driver_cited: "yes", cited_at: at.toISOString() }, true);
  };

  const issued = ticketIssuedText(driver, crash);
  const answerLine =
    driver.key === "driver"
      ? [ticketAnswerLine(crash), issued].filter(Boolean).join(" · ")
      : secondDriverAnswerLine(driver, crash);
  const checks = driver.key === "driver" ? (crash.ticket_checks ?? []) : [];
  const now = new Date();
  const occurredDay = crash.occurred_at
    ? toZoneWallTime(crash.occurred_at, timeZone).slice(0, 10)
    : undefined;

  return (
    <div
      id={id}
      className="flex scroll-mt-4 flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3 font-medium"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-sm/5 text-label">{driver.question}</span>
          <span className="text-xs/4 text-label-secondary">{answerLine}</span>
        </div>
        {canAnswer ? (
          <div className="flex gap-2">
            {TICKET_ANSWERS.map(([value, label]) => {
              const picked = driver.cited === value || (value === "yes" && askingWhen);
              return (
                <Button
                  key={value}
                  type="button"
                  variant="outline"
                  aria-pressed={picked}
                  className={cn(BUTTON, picked ? "text-primary hover:text-primary" : "text-label")}
                  disabled={answer.isPending}
                  onClick={() => {
                    // The picked answer stays as it is; the other one changes it.
                    if (driver.cited === value) return;
                    if (value === "yes" && recordable) {
                      setAskingWhen(true);
                      setCitedWall(toZoneWallTime(now, timeZone));
                      return;
                    }
                    setAskingWhen(false);
                    send({ driver_cited: value });
                  }}
                >
                  {answer.isPending &&
                  answer.variables?.driver_cited === value &&
                  !answer.variables?.cited_at &&
                  !answer.variables?.cited_within_8h ? (
                    <Spinner className="size-4" />
                  ) : null}
                  {label}
                </Button>
              );
            })}
          </div>
        ) : null}
      </div>

      {askingWhen ? (
        <div className="flex flex-col gap-2 border-t border-line pt-2">
          <span className="text-[13px] text-label-secondary">When was the ticket issued?</span>
          <div className="flex flex-wrap items-center gap-2">
            <CrashZonedDateTimeField
              value={citedWall}
              onChange={(value) => {
                setCitedWall(value);
                setWhenError(null);
              }}
              zoneLabel={crashZoneLabel(crash)}
              min={occurredDay}
              max={toZoneWallTime(now, timeZone).slice(0, 10)}
              invalid={Boolean(whenError)}
              disabled={answer.isPending}
              className="min-w-0 flex-1"
            />
            <Button
              type="button"
              className="h-9 gap-1.5 rounded-xl px-4"
              disabled={answer.isPending}
              onClick={saveWhen}
            >
              {answer.isPending && answer.variables?.cited_at ? (
                <Spinner className="size-4" />
              ) : null}
              Save
            </Button>
          </div>
          {whenError ? (
            <p role="alert" className="text-xs/4 text-accent-red">
              {whenError}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-label-secondary">
              Or: within 8 hours of the crash?
            </span>
            {WITHIN_8H_ANSWERS.map(([value, label]) => (
              <Button
                key={value}
                type="button"
                variant="outline"
                className={cn(BUTTON, "text-label")}
                disabled={answer.isPending}
                onClick={() => send({ driver_cited: "yes", cited_within_8h: value }, true)}
              >
                {answer.isPending && answer.variables?.cited_within_8h === value ? (
                  <Spinner className="size-4" />
                ) : null}
                {label}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              className="h-9 rounded-xl px-3 text-label-secondary"
              disabled={answer.isPending}
              onClick={() => {
                setAskingWhen(false);
                setWhenError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {checks.length > 0 ? (
        <div className="flex flex-col gap-0.5 border-t border-line pt-2">
          <span className="text-xs/4 text-label-secondary">
            {ticketChecksIntro(crash.driver?.full_name)}
          </span>
          {checks.map((check) => (
            <span key={check.hour} className="text-xs/4 text-label">
              {ticketCheckLine(check, crash, now)}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
