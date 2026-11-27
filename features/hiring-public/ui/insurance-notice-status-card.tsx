import type { ReactNode } from "react";

import { formatDateTime } from "@/shared/lib/format";
import { IconCheckCircle, IconInfoCircle, IconSlashCircle01, IconXCircle } from "@/shared/ui/icons";

import {
  decisionOf,
  type InsuranceDecisionBody,
  type InsuranceNotice,
} from "../model/insurance-notice";
import { PublicCard } from "@/shared/ui/public-page";

function StatusCard({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card">
        {icon}
      </span>
      <div className="flex max-w-lg flex-col gap-1">
        <h2 className="text-xl leading-6.5 font-semibold text-label">{title}</h2>
        {children}
      </div>
    </PublicCard>
  );
}

/**
 * A recorded decision. The notice answers only `decision` and `decided_at`, so
 * who decided and the reason show only right after deciding on this page
 * (`sent`); a later visit — or a colleague opening a forwarded link — gets the
 * decision and its date.
 */
export function InsuranceNoticeOutcomeCard({
  notice,
  sent,
}: {
  notice: InsuranceNotice;
  sent: InsuranceDecisionBody | null;
}) {
  const decision = decisionOf(notice.decision);
  const approved = decision === "approved";
  const driver = notice.driver.driverName ?? "the driver";
  const when = notice.decided_at ? ` on ${formatDateTime(notice.decided_at)}` : "";
  const mine = sent?.decision === decision ? sent : null;
  const verb = approved ? "approved" : "declined";

  return (
    <StatusCard
      icon={
        approved ? (
          <IconCheckCircle className="size-6 text-accent-green" />
        ) : (
          <IconXCircle className="size-6 text-accent-red" />
        )
      }
      title={mine ? `You ${verb} ${driver}` : `${driver} was ${verb}`}
    >
      <p className="text-sm font-medium text-label-tertiary">
        {mine
          ? `Your decision was sent to ${notice.company_name}${when}.`
          : `The decision was recorded${when}.`}
      </p>
      {mine?.decision === "declined" && mine.reason ? (
        <p className="mt-2 rounded-2xl border border-line bg-surface-card p-3 text-left text-sm font-medium break-words text-label-secondary">
          Reason: {mine.reason}
        </p>
      ) : null}
      <p className="mt-2 text-sm font-medium text-label-tertiary">
        To change the decision, contact {notice.company_name}.
      </p>
    </StatusCard>
  );
}

/** A notice the carrier cancelled, or one that expired before a decision. */
export function InsuranceNoticeClosedCard({ notice }: { notice: InsuranceNotice }) {
  return (
    <StatusCard
      icon={<IconSlashCircle01 className="size-6 text-accent-orange" />}
      title="This notice is no longer open"
    >
      <p className="text-sm font-medium text-label-tertiary">
        {notice.status === "expired"
          ? "It expired before a decision was made."
          : `${notice.company_name} withdrew it.`}{" "}
        Contact {notice.company_name} for a new one.
      </p>
    </StatusCard>
  );
}

/** A notice that asks for no decision (or is not open for one yet): for your records. */
export function InsuranceNoticeInfoCard({ notice }: { notice: InsuranceNotice }) {
  return (
    <StatusCard
      icon={<IconInfoCircle className="size-6 text-label-tertiary" />}
      title={notice.requires_approval ? "Not open for a decision yet" : "No decision needed"}
    >
      <p className="text-sm font-medium text-label-tertiary">
        {notice.requires_approval
          ? `This notice isn't open for a decision. Contact ${notice.company_name} with any questions.`
          : `This notice is for your records. Please add the driver to the policy, and contact ${notice.company_name} with any questions.`}
      </p>
    </StatusCard>
  );
}
