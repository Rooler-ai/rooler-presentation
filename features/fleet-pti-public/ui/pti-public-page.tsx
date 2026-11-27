"use client";

import { useState } from "react";

import { formatDateTime } from "@/shared/lib/format";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconCheckCircle } from "@/shared/ui/icons";
import { PublicCard, PublicLinkError } from "@/shared/ui/public-page";

import { usePtiPublicQuery } from "../hooks/use-pti-public-query";
import { useSubmitPtiMutation } from "../hooks/use-pti-public-mutations";
import { ptiPublicErrorKind } from "../lib/pti-public-errors";
import type { PTIOccurrenceRead } from "../model/types";
import { PtiPublicAiReviewCard } from "./pti-public-ai-review-card";
import { PtiPublicNoticeCard, PtiPublicRetryButton } from "./pti-public-notice-card";
import { PtiPublicStepCard } from "./pti-public-step-card";
import { PtiPublicWelcomeCard } from "./pti-public-welcome-card";

const LINK_COPY = {
  notFoundTitle: "This link is not valid",
  notFoundDescription:
    "Ask your dispatcher for a new link — a fresh one replaces this link right away.",
  goneTitle: "This link has expired",
  goneFallback: "Ask your dispatcher for a new link.",
};

const EDITABLE_STATUSES = new Set(["pending", "in_progress"]);

/**
 * The no-login PTI link (`/pti/{token}`, handoff
 * `pti-public-link-and-ai-review`): answer every step, attach photos, submit.
 * Mirrors the driver app's own PTI flow — the office review screen and the
 * approve/reject decision are unchanged, this is just another door into the
 * same occurrence. Read-only once submitted; the link keeps working to look
 * back at what was sent and, once reviewed, the AI's notes.
 */
export function PtiPublicPage({ token }: { token: string }) {
  const query = usePtiPublicQuery(token);

  if (query.isPending) {
    return (
      <PublicCard className="flex justify-center py-12">
        <Spinner className="size-6 text-label-tertiary" />
      </PublicCard>
    );
  }

  if (query.isError) {
    const kind = ptiPublicErrorKind(query.error);
    if (kind === "rate-limited") {
      return (
        <PtiPublicNoticeCard
          title="Too many requests"
          description="Wait a moment and try again."
          action={
            <PtiPublicRetryButton
              isPending={query.isFetching}
              onClick={() => query.refetch({ cancelRefetch: false })}
            />
          }
        />
      );
    }
    return (
      <PublicLinkError
        error={query.error}
        onRetry={() => query.refetch({ cancelRefetch: false })}
        copy={LINK_COPY}
      />
    );
  }

  return <PtiPublicForm token={token} occurrence={query.data} />;
}

function PtiPublicForm({ token, occurrence }: { token: string; occurrence: PTIOccurrenceRead }) {
  const submit = useSubmitPtiMutation(token);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const steps = [...(occurrence.steps ?? [])].sort((a, b) => a.order - b.order);
  const total = occurrence.total_steps ?? steps.length;
  const completed = occurrence.completed_steps ?? 0;
  const isEditable = EDITABLE_STATUSES.has(occurrence.status);
  const canSubmit = isEditable && total > 0 && completed >= total;

  // One step at a time: start on the welcome card, resume mid-list for a
  // driver who already answered some steps and came back to the same link.
  const firstIncomplete = steps.findIndex((s) => s.status !== "completed");
  const [started, setStarted] = useState(completed > 0);
  const [activeIndex, setActiveIndex] = useState(() =>
    firstIncomplete === -1 ? Math.max(steps.length - 1, 0) : firstIncomplete,
  );
  const activeStep = steps[Math.min(activeIndex, Math.max(steps.length - 1, 0))];

  const handleSubmit = () => {
    setSubmitError(null);
    submit.mutate(undefined, {
      onSuccess: () => showSuccessToast("Inspection submitted"),
      onError: (error) => {
        if (httpStatusOf(error) === 400) {
          setSubmitError(getApiErrorMessage(error, "This inspection can't be submitted yet."));
          return;
        }
        showApiErrorToast(error, "Could not submit the inspection.");
      },
    });
  };

  if (isEditable && !started) {
    return (
      <PtiPublicWelcomeCard
        occurrence={occurrence}
        resuming={completed > 0}
        onStart={() => setStarted(true)}
      />
    );
  }

  return (
    <>
      <PublicCard className="flex flex-col gap-3 p-4 md:p-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl leading-6.5 font-semibold text-label md:text-2xl">
            {occurrence.template_name ?? "Pre-trip inspection"}
          </h1>
          <p className="text-sm font-medium text-label-tertiary">Due {occurrence.due_date}</p>
        </div>

        {isEditable ? (
          <>
            <div
              role="progressbar"
              aria-label="Steps complete"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={completed}
              className="h-1.5 overflow-hidden rounded-full bg-line"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${total > 0 ? Math.max((completed / total) * 100, 2) : 0}%` }}
              />
            </div>
            <p className="text-sm font-medium text-label-secondary">
              Step {activeIndex + 1} of {steps.length} · {completed}/{total} complete
            </p>
          </>
        ) : (
          <SubmittedNotice occurrence={occurrence} />
        )}
      </PublicCard>

      {isEditable && activeStep ? (
        <>
          <PtiPublicStepCard
            key={activeStep.uuid}
            token={token}
            step={activeStep}
            position={activeIndex + 1}
            readOnly={false}
          />
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={activeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(i - 1, 0))}
              className="h-11 flex-1 cursor-pointer rounded-full text-sm font-semibold shadow-none"
            >
              Back
            </Button>
            {activeIndex < steps.length - 1 ? (
              <Button
                type="button"
                onClick={() => setActiveIndex((i) => Math.min(i + 1, steps.length - 1))}
                className="h-11 flex-1 cursor-pointer rounded-full text-sm font-semibold shadow-none"
              >
                Next
              </Button>
            ) : null}
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-1.5 md:gap-2">
          {steps.map((step, index) => (
            <PtiPublicStepCard
              key={step.uuid}
              token={token}
              step={step}
              position={index + 1}
              readOnly={!isEditable}
            />
          ))}
        </div>
      )}

      {!isEditable ? <PtiPublicAiReviewCard review={occurrence.ai_review} /> : null}

      {isEditable ? (
        <PublicCard className="flex flex-col items-center gap-2 p-4">
          <Button
            type="button"
            disabled={!canSubmit || submit.isPending}
            onClick={handleSubmit}
            className="h-12 w-full rounded-full text-base font-semibold shadow-none"
          >
            {submit.isPending ? (
              <Spinner className="size-4" />
            ) : (
              <IconCheckCircle className="size-5" />
            )}
            Submit inspection
          </Button>
          {!canSubmit ? (
            <span className="text-center text-[13px] font-medium text-label-tertiary">
              Finish every required step to submit.
            </span>
          ) : null}
          {submitError ? (
            <span className="text-center text-[13px] font-medium text-accent-red">
              {submitError}
            </span>
          ) : null}
        </PublicCard>
      ) : null}
    </>
  );
}

function SubmittedNotice({ occurrence }: { occurrence: PTIOccurrenceRead }) {
  if (occurrence.status === "approved") {
    return (
      <p className="text-sm font-medium text-accent-green">
        Approved{occurrence.reviewed_at ? ` on ${formatDateTime(occurrence.reviewed_at)}` : ""}.
      </p>
    );
  }
  if (occurrence.status === "rejected") {
    return (
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-accent-red">
          Rejected{occurrence.reviewed_at ? ` on ${formatDateTime(occurrence.reviewed_at)}` : ""}.
        </p>
        {occurrence.review_note ? (
          <p className="text-sm text-label-secondary">{occurrence.review_note}</p>
        ) : null}
      </div>
    );
  }
  return (
    <p className="text-sm font-medium text-label-secondary">
      Submitted. Your dispatcher will review it from here.
    </p>
  );
}
