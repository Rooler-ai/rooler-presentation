"use client";

import { Fragment, type ComponentType, type SVGProps } from "react";

import type { AIReviewRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { OutlineStatusBadge } from "@/shared/ui";
import {
  IconCheck,
  IconCheckCircle,
  IconClipboard,
  IconClock,
  IconLock01,
  IconStar06,
  IconXCircle,
} from "@/shared/ui/icons";

import {
  checkGlyph,
  checkStatusTone,
  reviewBlockers,
  reviewDeductions,
  reviewFactLines,
  verdictBadge,
  type ReviewBlocker,
  type ScreeningCheck,
} from "../../../../../lib/screening-board";
import { StepBodyDivider } from "../step-body-parts";
import { ProviderChip } from "./provider-chip";
import { ScreeningCheckActions, ViewReportLink } from "./screening-check-actions";

/** The lines the page owns: why a report has no score, and why its facts stay hidden. */
const NOT_SCORED_NOTE = "Not scored. A score is only given once every blocker passes.";
const FACTS_HIDDEN_NOTE = "Details from this report are hidden because it is about someone else.";
const SCORE_LABEL = "Driving risk score";

const clampPercent = (value: number) => Math.min(100, Math.max(0, value));

/** The 24px round glyph before a check: a check once done, a clock while waiting, empty otherwise. */
const CheckGlyph = ({ status }: { status: string }) => {
  const glyph = checkGlyph(status);
  return (
    <span
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full border border-line",
        glyph === "none" ? "bg-surface" : "bg-surface-card",
      )}
    >
      {glyph === "check" ? <IconCheck className="size-4 text-primary" aria-hidden="true" /> : null}
      {glyph === "clock" ? (
        <IconClock className="size-4 text-accent-orange" aria-hidden="true" />
      ) : null}
    </span>
  );
};

/** Where a check without a review stands: what came back, when it was requested, the reminder. */
const checkLines = (check: ScreeningCheck): string[] => {
  const lines: string[] = [];
  if (check.summary) lines.push(check.summary);
  else if (check.ordered_at) lines.push(`Requested ${formatDate(check.ordered_at)}.`);
  if (check.reminder_sent_at) lines.push(`Reminder sent ${formatDate(check.reminder_sent_at)}.`);
  return lines;
};

/** A 16px glyph before a secondary line — the lock on "Not scored", the clipboard on hidden facts. */
const NoteLine = ({
  icon: Icon,
  children,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  children: string;
}) => (
  <p className="flex items-start gap-2 text-sm/5 font-medium text-label-secondary">
    <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
    {children}
  </p>
);

/** A blocker: its name with a check, or in red with an x; the reason under it. */
const BlockerRow = ({ blocker }: { blocker: ReviewBlocker }) => (
  <div className="flex flex-col gap-0.5">
    <p
      className={cn(
        "flex items-center gap-2 text-sm/5 font-medium",
        blocker.pass ? "text-label" : "text-accent-red",
      )}
    >
      {blocker.label}
      {blocker.pass ? (
        <IconCheckCircle className="size-4 shrink-0" aria-hidden="true" />
      ) : (
        <IconXCircle className="size-4 shrink-0" aria-hidden="true" />
      )}
      <span className="sr-only">{blocker.pass ? "(passes)" : "(fails)"}</span>
    </p>
    {blocker.detail ? (
      <p className="text-xs/4.5 font-medium text-label-secondary">{blocker.detail}</p>
    ) : null}
  </div>
);

/**
 * The score against the pass mark: the numbers, a 12px bar with the mark
 * ticked on it, the points it lost, a line on the score.
 */
const ScoreBox = ({ review, passMark }: { review: AIReviewRead; passMark: number | null }) => {
  const score = review.score ?? 0;
  const deductions = reviewDeductions(review);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line p-3 text-sm/5 font-medium">
      <div className="flex items-center justify-between gap-3">
        <span className="text-label">{SCORE_LABEL}</span>
        <span className="flex items-center gap-1.5 text-label" aria-hidden="true">
          {score}
          {passMark !== null ? (
            <>
              <span>/</span>
              <span className="text-label-secondary">{passMark}</span>
            </>
          ) : null}
        </span>
      </div>
      <div
        role="meter"
        aria-label={SCORE_LABEL}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score}
        aria-valuetext={
          passMark !== null ? `${score} of 100, pass mark ${passMark}` : `${score} of 100`
        }
        className="relative h-3 w-full rounded-xl bg-surface-tertiary"
      >
        <div
          className="h-full rounded-xl bg-primary"
          style={{ width: `${clampPercent(score)}%` }}
        />
        {passMark !== null ? (
          <span
            className="absolute -top-1.5 h-6 w-1 -translate-x-1/2 rounded-xl bg-primary-disabled"
            style={{ left: `${clampPercent(passMark)}%` }}
            aria-hidden="true"
          />
        ) : null}
      </div>
      {deductions.length > 0 ? (
        <ul className="flex flex-col gap-0.5 text-label-secondary">
          {deductions.map((deduction, index) => (
            <li key={`${deduction.label}-${index}`} className="flex justify-between gap-3">
              <span>{deduction.label}</span>
              <span className="shrink-0 tabular-nums">{deduction.points}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {review.summary ? <p className="text-label">{review.summary}</p> : null}
    </div>
  );
};

/** "From the report" — the facts as bullets on the card surface. */
const FactsBox = ({ facts }: { facts: string[] }) => (
  <div className="flex flex-col gap-1 rounded-xl border border-line bg-surface-card p-3 text-sm/5 font-medium">
    <p className="text-label">From the report</p>
    <ul className="list-disc space-y-0.5 pl-5.25 text-label-secondary">
      {facts.map((fact, index) => (
        <li key={`${fact}-${index}`}>{fact}</li>
      ))}
    </ul>
  </div>
);

/**
 * The AI's review of a report (Figma 5508:95274): the dated header with its
 * verdict, the blockers it checked, the score or why there is none (a check
 * type that is never scored shows the AI's summary line instead), the facts
 * it read off the report (or that they are hidden), and the source report.
 */
const AiReviewCard = ({
  check,
  review,
  passMark,
}: {
  check: ScreeningCheck;
  review: AIReviewRead;
  passMark: number | null;
}) => {
  const badge = verdictBadge(review, passMark);
  const blockers = reviewBlockers(review);
  const facts = reviewFactLines(review);
  const scored = review.score !== null && review.score !== undefined;

  return (
    <div className="flex flex-col gap-2 rounded-[10px] border border-line px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-sm/5 font-medium text-primary">
            <IconStar06 className="size-4 shrink-0" aria-hidden="true" />
            AI review
          </span>
          <span className="h-3 w-px shrink-0 bg-line" aria-hidden="true" />
          <span className="text-xs/5 font-medium text-label-secondary">
            {formatDate(review.created_at)}
          </span>
        </div>
        <OutlineStatusBadge label={badge.label} className={badge.tone} />
      </div>
      {blockers.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
          {blockers.map((blocker, index) => (
            <Fragment key={blocker.code}>
              {index > 0 ? <StepBodyDivider /> : null}
              <BlockerRow blocker={blocker} />
            </Fragment>
          ))}
        </div>
      ) : null}
      {scored ? (
        <ScoreBox review={review} passMark={passMark} />
      ) : review.verdict === "blocked" ? (
        <NoteLine icon={IconLock01}>{NOT_SCORED_NOTE}</NoteLine>
      ) : review.summary ? (
        <p className="text-sm/5 font-medium text-label">{review.summary}</p>
      ) : null}
      {review.facts_hidden ? <NoteLine icon={IconClipboard}>{FACTS_HIDDEN_NOTE}</NoteLine> : null}
      {facts.length > 0 ? <FactsBox facts={facts} /> : null}
      <ViewReportLink check={check}>View source report (PDF)</ViewReportLink>
    </div>
  );
};

interface CardProps {
  candidateUuid: string;
  check: ScreeningCheck;
  passMark: number | null;
  readOnly: boolean;
}

/** A reviewed check (Figma 5494:95031): name, chip and pill; the AI's review; what is left to do. */
const ReviewedCheckCard = ({
  candidateUuid,
  check,
  review,
  passMark,
  readOnly,
}: CardProps & { review: AIReviewRead }) => (
  <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="text-sm/5 font-medium text-label">{check.label}</span>
        {check.provider ? <ProviderChip provider={check.provider} /> : null}
      </div>
      <OutlineStatusBadge label={check.status_label} className={checkStatusTone(check.status)} />
    </div>
    <AiReviewCard check={check} review={review} passMark={passMark} />
    {check.override_reason ? (
      <p className="text-sm/5 font-medium text-label-secondary">
        Override reason: {check.override_reason}
      </p>
    ) : null}
    {check.note ? <p className="text-sm/5 font-medium text-label-secondary">{check.note}</p> : null}
    <ScreeningCheckActions candidateUuid={candidateUuid} check={check} readOnly={readOnly} />
  </div>
);

/**
 * A check still on its way (Figma 5483:92809): the glyph, its name and
 * provider chip, where it stands, the status pill, and the actions it offers.
 */
const PendingCheckCard = ({ candidateUuid, check, readOnly }: CardProps) => {
  const lines = checkLines(check);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-1.5">
          <CheckGlyph status={check.status} />
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm/5 font-medium text-label">{check.label}</span>
              {check.provider ? <ProviderChip provider={check.provider} /> : null}
            </div>
            {lines.length > 0 || check.note ? (
              <div className="flex flex-col gap-0.5 font-medium text-label-tertiary">
                {lines.map((line) => (
                  <p key={line} className="text-sm/5">
                    {line}
                  </p>
                ))}
                {check.note ? <p className="text-xs/4.5">{check.note}</p> : null}
              </div>
            ) : null}
          </div>
        </div>
        <OutlineStatusBadge label={check.status_label} className={checkStatusTone(check.status)} />
      </div>
      <div className="flex flex-col gap-2 pl-8 empty:hidden">
        <ViewReportLink check={check}>View report</ViewReportLink>
        <ScreeningCheckActions candidateUuid={candidateUuid} check={check} readOnly={readOnly} />
      </div>
    </div>
  );
};

/** One check, drawn for where it stands: the AI-review card once a review exists, else the checks card. */
export const ScreeningCheckCard = (props: CardProps) => {
  const review = props.check.latest_review;
  return review ? (
    <ReviewedCheckCard {...props} review={review} />
  ) : (
    <PendingCheckCard {...props} />
  );
};
