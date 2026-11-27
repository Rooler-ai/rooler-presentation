"use client";

import { useState } from "react";

import { Spinner } from "@/shared/ui/components/spinner";

import { useInsuranceNoticeQuery } from "../hooks/use-insurance-notice";
import { insuranceNoticeView, type InsuranceDecisionBody } from "../model/insurance-notice";
import { HiringLinkError } from "./hiring-link-error";
import { InsuranceDecisionForm } from "./insurance-decision-form";
import {
  InsuranceNoticeClosedCard,
  InsuranceNoticeInfoCard,
  InsuranceNoticeOutcomeCard,
} from "./insurance-notice-status-card";
import { InsuranceNoticeSummaryCard } from "./insurance-notice-summary-card";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * The insurer's page (`/hiring/insurance-notices/{token}`), opened from the
 * carrier's new-driver notice email. No login: the link token is the
 * credential. The carrier and the masked driver summary, then Approve /
 * Decline — approval completes the case's insurance step, a decline puts it
 * back to the carrier with the reason — or the decision already recorded.
 */
export function InsuranceNoticePage({ token }: { token: string }) {
  const noticeQuery = useInsuranceNoticeQuery(token);
  // The response has no reason / decider: keep what was sent from this page.
  const [sent, setSent] = useState<InsuranceDecisionBody | null>(null);

  if (noticeQuery.isPending) {
    return (
      <PublicCard className="flex justify-center py-12">
        <Spinner className="size-6 text-label-tertiary" />
      </PublicCard>
    );
  }
  if (noticeQuery.isError) {
    return <HiringLinkError error={noticeQuery.error} onRetry={() => noticeQuery.refetch()} />;
  }

  const notice = noticeQuery.data;
  const view = insuranceNoticeView(notice);
  const driver = notice.driver.driverName ?? "a new driver";
  const intro =
    view === "info" && !notice.requires_approval
      ? `${notice.company_name} is hiring ${driver} and is letting you know so the driver can be added to the policy.`
      : view === "decide"
        ? `${notice.company_name} is hiring ${driver} and asks you to approve or decline the driver for their insurance policy.`
        : `${notice.company_name} is hiring ${driver} and asked for your decision on the driver for their insurance policy.`;

  return (
    <>
      <InsuranceNoticeSummaryCard notice={notice} intro={intro} />
      {view === "decided" ? <InsuranceNoticeOutcomeCard notice={notice} sent={sent} /> : null}
      {view === "closed" ? <InsuranceNoticeClosedCard notice={notice} /> : null}
      {view === "info" ? <InsuranceNoticeInfoCard notice={notice} /> : null}
      {view === "decide" ? (
        <InsuranceDecisionForm token={token} notice={notice} onDecided={setSent} />
      ) : null}
    </>
  );
}
