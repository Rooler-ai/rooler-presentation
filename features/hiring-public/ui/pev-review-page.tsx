"use client";

import { formatDate } from "@/shared/lib/format";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconShieldTick } from "@/shared/ui/icons";

import { usePevReviewQuery } from "../hooks/use-pev-review";
import { statementKindTitle, type PevReview } from "../model/pev-review";
import { HiringLinkError } from "./hiring-link-error";
import { PevAnswerCard } from "./pev-answer-card";
import { PevStatementForm } from "./pev-statement-form";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * What previous employers said about the driver (`/hiring/pev/{token}`, 49 CFR
 * 391.23(i)): the rights text, one card per employer answer or good-faith
 * close, the statements already sent and the form to ask for a correction or
 * add a statement. Unauthenticated — the `pev_review` link token is the
 * credential. Never shows drug and alcohol answers or staff notes (the API
 * does not send them).
 */
export function PevReviewPage({ token }: { token: string }) {
  const reviewQuery = usePevReviewQuery(token);

  if (reviewQuery.isPending) {
    return (
      <PublicCard className="flex justify-center py-12">
        <Spinner className="size-6 text-label-tertiary" />
      </PublicCard>
    );
  }
  if (reviewQuery.isError && !reviewQuery.data) {
    return <HiringLinkError error={reviewQuery.error} onRetry={() => reviewQuery.refetch()} />;
  }

  const review = reviewQuery.data;
  const company = review.company_name || "The company";

  return (
    <>
      <IntroCard review={review} company={company} />
      {review.answers.length > 0 ? (
        <div className="flex flex-col gap-1.5 md:gap-2">
          {review.answers.map((answer) => (
            <PevAnswerCard key={answer.uuid} answer={answer} />
          ))}
        </div>
      ) : (
        <PublicCard className="px-4 py-8 text-center">
          <p className="text-sm font-medium text-label-tertiary">
            No previous employer has answered yet.
          </p>
        </PublicCard>
      )}
      {review.statements.length > 0 ? <StatementsCard review={review} /> : null}
      <PevStatementForm token={token} companyName={company} answers={review.answers} />
    </>
  );
}

function IntroCard({ review, company }: { review: PevReview; company: string }) {
  return (
    <PublicCard className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5 md:gap-0">
        <h1 className="text-base leading-5.5 font-semibold text-label md:text-xl md:leading-6.5">
          Your previous employers&apos; answers
        </h1>
        <p className="text-[13px] leading-4.5 font-medium text-label-tertiary md:text-sm md:leading-5">
          {review.person_first_name ? `Hi ${review.person_first_name}, ` : ""}
          {company} asked the companies you drove for about your safety history.
        </p>
      </div>
      <div className="flex items-start gap-2 rounded-2xl border border-line bg-surface-card px-3 py-2.5">
        <IconShieldTick className="mt-0.5 size-5 shrink-0 text-label-tertiary" />
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-medium text-label">{review.rights_text}</p>
          {review.expires_at ? (
            <p className="text-xs font-medium text-label-tertiary">
              This link works until {formatDate(review.expires_at)}.
            </p>
          ) : null}
        </div>
      </div>
    </PublicCard>
  );
}

function StatementsCard({ review }: { review: PevReview }) {
  return (
    <PublicCard className="flex flex-col gap-3">
      <h2 className="text-base leading-5.5 font-semibold text-label">What you sent</h2>
      <ul className="flex flex-col gap-1.5">
        {review.statements.map((statement) => (
          <li
            key={statement.uuid}
            className="flex flex-col gap-1 rounded-xl border border-line bg-surface-card px-3 py-2"
          >
            <span className="text-[13px] leading-4.5 font-medium text-label-tertiary">
              {[
                statementKindTitle(statement.kind),
                statement.employer_name ? `about ${statement.employer_name}` : null,
                statement.created_at ? formatDate(statement.created_at) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <p className="text-sm font-medium break-words whitespace-pre-line text-label">
              {statement.body}
            </p>
          </li>
        ))}
      </ul>
    </PublicCard>
  );
}
