import type { PublicUnitNotice } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { IconTruck01 } from "@/shared/ui/icons";
import { PublicCard } from "@/shared/ui/public-page";

import { acordLines, askSentence, caseLabel, noticeDates } from "../lib/unit-notice";

/**
 * Who is asking and what: the carrier, "{Carrier} asks you to add truck 226 to
 * policy PD-1 (Physical damage, Progressive)", the case's message and the
 * dates (acquired / left, answer by), with how long the link works.
 */
export function UnitNoticeSummaryCard({ notice }: { notice: PublicUnitNotice }) {
  const dates = noticeDates(notice);
  const kind = caseLabel(notice.case);
  const linkUntil = notice.expires_at ? formatDate(notice.expires_at) : "—";

  return (
    <PublicCard className="flex flex-col gap-4 p-4 md:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label-secondary">
          <IconTruck01 className="size-5" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-[13px] leading-4.5 font-medium text-label-tertiary">
            {notice.action === "remove" ? "Remove from policy" : "Add to policy"}
            {kind ? ` · ${kind}` : null}
          </p>
          <h1 className="text-xl leading-6.5 font-semibold break-words text-label">
            {notice.carrier.name}
          </h1>
        </div>
      </div>

      <p className="text-base leading-6 font-medium break-words text-label">
        {askSentence(notice)}
      </p>

      {notice.message?.trim() ? (
        <p className="rounded-2xl border border-line bg-surface-card p-3 text-sm font-medium break-words text-label-secondary">
          {notice.message}
        </p>
      ) : null}

      {dates.length > 0 ? (
        <dl className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:gap-x-8">
          {dates.map((date) => (
            <div key={date.label} className="flex flex-col gap-0.5">
              <dt className="text-[13px] leading-4.5 font-medium text-label-tertiary">
                {date.label}
              </dt>
              <dd className="text-sm leading-5 font-semibold text-label">{date.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {linkUntil !== "—" ? (
        <p className="text-[13px] leading-4.5 font-medium text-label-tertiary">
          This link works until {linkUntil}.
        </p>
      ) : null}
    </PublicCard>
  );
}

/** The unit's ACORD 129 row, label → value in the backend's field order. */
export function UnitNoticeAcordCard({ notice }: { notice: PublicUnitNotice }) {
  const lines = acordLines(notice);
  if (lines.length === 0) return null;

  return (
    <PublicCard className="flex flex-col gap-3 p-4 md:p-6" aria-labelledby="unit-acord-title">
      <div className="flex flex-col gap-0.5">
        <h2 id="unit-acord-title" className="text-lg leading-6 font-semibold text-label">
          Unit details
        </h2>
        <p className="text-sm font-medium text-label-tertiary">
          As listed on the ACORD 129 schedule.
        </p>
      </div>
      <dl className="flex flex-col divide-y divide-line rounded-2xl border border-line">
        {lines.map((line) => (
          <div
            key={line.key}
            className="flex flex-col gap-0.5 px-3 py-2.5 sm:flex-row sm:items-baseline sm:gap-4"
          >
            <dt className="text-[13px] leading-4.5 font-medium text-label-tertiary sm:w-48 sm:shrink-0">
              {line.label}
            </dt>
            <dd
              className={
                line.key === "vin"
                  ? "font-mono text-sm leading-5 break-all text-label"
                  : "text-sm leading-5 font-medium break-words text-label"
              }
            >
              {line.value}
            </dd>
          </div>
        ))}
      </dl>
    </PublicCard>
  );
}
