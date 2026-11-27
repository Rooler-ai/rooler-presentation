import type { ReactNode } from "react";

import { formatDate, formatDateTime } from "@/shared/lib/format";
import { IconFileAttachment01 } from "@/shared/ui/icons";

import { cdlClassStateText, experienceText, type InsuranceNotice } from "../model/insurance-notice";
import { PublicCard } from "@/shared/ui/public-page";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <dt className="shrink-0 text-sm font-medium text-label-tertiary sm:w-40">{label}</dt>
      <dd className="min-w-0 text-sm font-medium break-words text-label">{children}</dd>
    </div>
  );
}

/**
 * Who is asking, when, and the driver as the backend gives it (date of birth as
 * the year, CDL as the last 4 — the link can be forwarded). The full details
 * are in the PDF attached to the email; the page offers no download.
 */
export function InsuranceNoticeSummaryCard({
  notice,
  intro,
}: {
  notice: InsuranceNotice;
  intro: ReactNode;
}) {
  const { driver } = notice;
  const classState = cdlClassStateText(driver);
  const experience = experienceText(driver.experienceYears);

  return (
    <PublicCard className="flex flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">New driver notice</h1>
        <p className="text-sm font-medium text-label-tertiary">{intro}</p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3 md:p-4">
          <h2 className="text-sm font-semibold text-label">Sent by</h2>
          <dl className="flex flex-col gap-2">
            <Row label="Carrier">{notice.company_name}</Row>
            {notice.sent_at ? <Row label="Sent">{formatDateTime(notice.sent_at)}</Row> : null}
          </dl>
        </section>

        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3 md:p-4">
          <h2 className="text-sm font-semibold text-label">Driver</h2>
          <dl className="flex flex-col gap-2">
            <Row label="Name">{driver.driverName ?? "—"}</Row>
            {driver.dateOfBirth ? <Row label="Date of birth">{driver.dateOfBirth}</Row> : null}
            {driver.position ? <Row label="Position">{driver.position}</Row> : null}
            {driver.startDate ? <Row label="Start date">{formatDate(driver.startDate)}</Row> : null}
            {experience ? <Row label="CDL experience">{experience}</Row> : null}
          </dl>
        </section>
      </div>

      {driver.cdlNumber || classState || driver.cdlExpires || driver.endorsements.length > 0 ? (
        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3 md:p-4">
          <h2 className="text-sm font-semibold text-label">Commercial driver&apos;s license</h2>
          <dl className="flex flex-col gap-2">
            {driver.cdlNumber ? <Row label="Number">{driver.cdlNumber}</Row> : null}
            {classState ? <Row label="Class and state">{classState}</Row> : null}
            {driver.cdlExpires ? <Row label="Expires">{formatDate(driver.cdlExpires)}</Row> : null}
            {driver.endorsements.length > 0 ? (
              <Row label="Endorsements">{driver.endorsements.join(", ")}</Row>
            ) : null}
          </dl>
        </section>
      ) : null}

      <p className="flex items-start gap-2 text-sm font-medium text-label-tertiary">
        <IconFileAttachment01 className="mt-0.5 size-5 shrink-0" />
        {driver.mvrShared
          ? "The full date of birth and CDL number are in the PDF attached to the email from the carrier, with the driver's motor vehicle record."
          : "The full date of birth and CDL number are in the PDF attached to the email from the carrier."}
      </p>
    </PublicCard>
  );
}
