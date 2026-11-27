"use client";

import type { ReactNode } from "react";

import { formatDate, formatDateTime } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAlertTriangle, IconDownload01 } from "@/shared/ui/icons";

import type { PevEmployerSummary } from "../model/pev-employer";
import { PublicCard } from "@/shared/ui/public-page";

const monthText = (ym: string | null | undefined) => {
  const match = /^(\d{4})-(\d{2})/.exec(ym ?? "");
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, 1).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
};

/** "Apr 2020 – Jan 2024" from the claim (its own text first). */
export const claimDatesText = (summary: PevEmployerSummary): string | null => {
  const { claim } = summary;
  if (claim.dates_text) return claim.dates_text;
  const from = monthText(claim.from_month);
  if (!from) return null;
  return `${from} – ${monthText(claim.to_month) ?? "present"}`;
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <dt className="shrink-0 text-sm font-medium text-label-tertiary sm:w-40">{label}</dt>
      <dd className="min-w-0 text-sm font-medium break-words text-label">{children}</dd>
    </div>
  );
}

/**
 * Who is asking, about which driver and job, by when — and the driver's signed
 * release (391.23 / 40.25) when it is on file.
 */
export function PevEmployerSummaryCard({
  summary,
  sessionExpiresAt,
  onDownloadRelease,
  downloadingRelease,
}: {
  summary: PevEmployerSummary;
  sessionExpiresAt: string | null;
  onDownloadRelease: () => void;
  downloadingRelease: boolean;
}) {
  const { requester, driver, claim } = summary;
  const dates = claimDatesText(summary);
  const contact = [requester.phone, requester.email].filter(Boolean).join(" · ");

  return (
    <PublicCard className="flex flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">
          Previous employment verification
        </h1>
        <p className="text-sm font-medium text-label-tertiary">
          {requester.name || "A company"} is hiring {driver.name}, who listed{" "}
          {summary.employer_name} as a previous employer. Under 49 CFR 391.23 they ask you to
          confirm the employment
          {summary.answer_by ? ` by ${formatDate(summary.answer_by)}` : ""}.
        </p>
      </div>

      {summary.late ? (
        <p className="flex items-start gap-2 rounded-2xl border border-accent-orange/30 bg-accent-orange/5 p-3 text-sm font-medium text-label">
          <IconAlertTriangle className="mt-0.5 size-5 shrink-0 text-accent-orange" />
          The 30 days to answer have passed. You can still answer — it is recorded as late.
        </p>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3 md:p-4">
          <h2 className="text-sm font-semibold text-label">Requested by</h2>
          <dl className="flex flex-col gap-2">
            <Row label="Company">{requester.name || "—"}</Row>
            {requester.dot_number ? <Row label="USDOT number">{requester.dot_number}</Row> : null}
            {contact ? <Row label="Contact">{contact}</Row> : null}
            <Row label="Reference">{summary.reference}</Row>
            {summary.received_on ? <Row label="Sent">{formatDate(summary.received_on)}</Row> : null}
            {summary.answer_by ? (
              <Row label="Answer by">{formatDate(summary.answer_by)}</Row>
            ) : null}
          </dl>
        </section>

        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3 md:p-4">
          <h2 className="text-sm font-semibold text-label">The driver</h2>
          <dl className="flex flex-col gap-2">
            <Row label="Name">{driver.name}</Row>
            {driver.date_of_birth ? (
              <Row label="Date of birth">{formatDate(driver.date_of_birth)}</Row>
            ) : null}
            {driver.ssn_last4 ? <Row label="SSN">Ending in {driver.ssn_last4}</Row> : null}
            {summary.application_date ? (
              <Row label="Applied">{formatDate(summary.application_date)}</Row>
            ) : null}
          </dl>
        </section>
      </div>

      <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3 md:p-4">
        <h2 className="text-sm font-semibold text-label">
          What the driver listed for {summary.employer_name}
        </h2>
        <dl className="flex flex-col gap-2">
          <Row label="Dates">{dates ?? "—"}</Row>
          <Row label="Position">{claim.position || "—"}</Row>
          {claim.city_state ? <Row label="Location">{claim.city_state}</Row> : null}
        </dl>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-label-tertiary">
          {summary.release_available
            ? `The driver signed a release authorizing you to share this information${
                summary.release_signed_on ? ` on ${formatDate(summary.release_signed_on)}` : ""
              }.`
            : `The driver's signed release isn't available online. Ask ${requester.name || "the company that sent the request"} for a copy.`}
        </p>
        {summary.release_available ? (
          <Button
            type="button"
            variant="outline"
            disabled={downloadingRelease}
            onClick={onDownloadRelease}
            className="h-11 shrink-0 rounded-xl px-3 md:h-9"
          >
            {downloadingRelease ? (
              <Spinner className="size-4" />
            ) : (
              <IconDownload01 className="size-5" />
            )}
            Driver&apos;s signed release
          </Button>
        ) : null}
      </div>

      {sessionExpiresAt ? (
        <p className="text-xs font-medium text-label-tertiary">
          For security this page stays open until {formatDateTime(sessionExpiresAt)}. After that
          you&apos;ll need a new code — your answers stay on the page.
        </p>
      ) : null}
    </PublicCard>
  );
}
