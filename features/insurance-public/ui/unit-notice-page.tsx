"use client";

/**
 * # Insurer unit notice (`/insurance/unit-notice/{token}`, spec §55)
 *
 * What an insurance agent sees after following the link in Rooler's "add /
 * remove this unit" email — no login, the token is the credential (30 days).
 * One screen, mobile-first:
 *
 * 1. the ask — the carrier, "{Carrier} asks you to add truck 226 to policy
 *    PD-1 (Physical damage, Progressive)", the case message, the dates;
 * 2. the unit's ACORD 129 details, label → value in `acord_fields` order;
 * 3. the answer — when `can_decide`, the offered `decisions` (added / removed /
 *    declined), the effective date and a note; once answered, the outcome.
 *
 * Calls (`docs/guides/fleet/05-insurance-notices-and-reports.md`, "The agent's
 * approve link"): `GET /public/insurance/unit-notices/{token}` (the first open
 * is recorded; 10 per token / 30 per IP per minute, so never refetched in the
 * background) → `POST …/{token}/decision`.
 *
 * States, each one card: loading; unknown link (404) / expired link (410) →
 * ask the carrier for a new one; too many requests (429 → wait, retry);
 * network → retry. On the answer: 409 (answered differently, cancelled) and
 * 404 / 410 reread the notice, so the page shows the outcome or the link
 * error; 409 / 422 / 429 read out under the button; the rest toast.
 */
import { useState } from "react";

import type { AppFleetInsuranceSchemasNoticesPublicDecisionIn } from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { PublicCard, PublicLinkError } from "@/shared/ui/public-page";

import { useUnitNoticeQuery } from "../hooks";
import { decisionOf, unitNoticeErrorKind, unitNoticeView } from "../lib/unit-notice";
import { UnitNoticeDecisionForm } from "./unit-notice-decision-form";
import {
  UnitNoticeClosedCard,
  UnitNoticeOutcomeCard,
  UnitNoticeRateLimitedCard,
} from "./unit-notice-status-card";
import { UnitNoticeAcordCard, UnitNoticeSummaryCard } from "./unit-notice-summary-card";

const NEW_LINK = "Ask the carrier who sent it for a new link.";

export function UnitNoticePage({ token }: { token: string }) {
  const noticeQuery = useUnitNoticeQuery(token);
  // The notice keeps no note: remember what was sent from this page.
  const [sent, setSent] = useState<AppFleetInsuranceSchemasNoticesPublicDecisionIn | null>(null);

  // Every read is recorded and rate limited: a refetch already in flight is
  // joined, never cancelled and re-sent.
  const retry = () => noticeQuery.refetch({ cancelRefetch: false });

  if (noticeQuery.isPending) {
    return (
      <PublicCard className="flex justify-center py-12" aria-busy="true">
        <Spinner className="size-6 text-label-tertiary" aria-label="Loading the notice" />
      </PublicCard>
    );
  }

  const errorKind = noticeQuery.isError ? unitNoticeErrorKind(noticeQuery.error) : null;
  const linkGone = errorKind === "not-found" || errorKind === "gone";
  // A failed reread (rate limited, offline) keeps the notice already on screen;
  // a link that went away replaces it.
  if (noticeQuery.isError && (linkGone || noticeQuery.data === undefined)) {
    const error = noticeQuery.error;
    if (errorKind === "rate-limited") {
      return (
        <UnitNoticeRateLimitedCard
          action={<RetryButton isPending={noticeQuery.isFetching} onClick={retry} />}
        />
      );
    }
    return (
      <PublicLinkError
        error={error}
        onRetry={retry}
        action={
          errorKind === "other" ? (
            <RetryButton isPending={noticeQuery.isFetching} onClick={retry} />
          ) : undefined
        }
        copy={{
          notFoundTitle: "This link isn't valid",
          notFoundDescription: `It may have been mistyped or replaced. ${NEW_LINK}`,
          goneTitle: "This link has expired",
          goneFallback: `Links work for 30 days. ${NEW_LINK}`,
        }}
      />
    );
  }

  const notice = noticeQuery.data;
  if (!notice) return null;
  const view = unitNoticeView(notice);
  const mine = sent !== null && decisionOf(notice.decision) === sent.decision;

  return (
    <>
      <UnitNoticeSummaryCard notice={notice} />
      <UnitNoticeAcordCard notice={notice} />
      {view === "decided" ? (
        <UnitNoticeOutcomeCard
          notice={notice}
          mine={mine}
          note={mine ? (sent?.note ?? null) : null}
        />
      ) : null}
      {view === "decide" ? (
        <UnitNoticeDecisionForm token={token} notice={notice} onDecided={setSent} />
      ) : null}
      {view === "cancelled" || view === "confirmed" || view === "closed" ? (
        <UnitNoticeClosedCard notice={notice} view={view} />
      ) : null}
    </>
  );
}

function RetryButton({ isPending, onClick }: { isPending: boolean; onClick: () => unknown }) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      disabled={isPending}
      aria-busy={isPending || undefined}
      className="h-11 rounded-xl px-4"
    >
      {isPending ? <Spinner className="size-4" aria-hidden="true" /> : null}
      Try again
    </Button>
  );
}
