"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import type { SignedRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCheckCircle,
  IconChevronLeft,
} from "@/shared/ui/icons";

import { useApplicationReviewQuery } from "../hooks/use-application-queries";
import { isLinkConflict, useSignApplicationMutation } from "../hooks/use-application-mutations";
import type { ApplicationReview } from "../model/application-form";
import { ConsentCheckRow } from "./consent-check-row";
import { HiringLinkError } from "./hiring-link-error";
import { INPUT_CLASS } from "./application-field";
import { PublicCard } from "@/shared/ui/public-page";

const signSchema = z.object({
  intent: z.boolean().refine((value) => value, "Tick the box above to sign."),
  typedSignature: z.string().trim().min(2, "Type your full name to sign.").max(200),
});

type SignValues = z.infer<typeof signSchema>;

/**
 * "Review and sign" (`GET …/review`): what is missing, by page, with a jump to
 * each page; the coverage problems and invalid answers that block signing; the
 * non-blocking warnings; the certification and authorization texts; then the
 * dated signature box, the typed name and "Sign and submit".
 */
export function ApplicationReviewCard({
  token,
  carrierName,
  afterSaves,
  onJump,
  onBack,
  onConflict,
  onSigned,
}: {
  token: string;
  carrierName: string;
  afterSaves: () => Promise<unknown>;
  onJump: (page: number) => void;
  onBack: () => void;
  onConflict: (error: unknown) => void;
  onSigned: (result: SignedRead) => void;
}) {
  const reviewQuery = useApplicationReviewQuery(token, afterSaves);
  const conflict = reviewQuery.isError && isLinkConflict(reviewQuery.error);

  const onConflictRef = useRef(onConflict);
  useEffect(() => {
    onConflictRef.current = onConflict;
  });

  // Signed meanwhile, share not ticked, or the link expired — the page decides (once per error).
  useEffect(() => {
    if (conflict) onConflictRef.current(reviewQuery.error);
  }, [conflict, reviewQuery.error]);

  if (reviewQuery.isPending || conflict) {
    return (
      <PublicCard className="flex justify-center py-12">
        <Spinner className="size-6 text-label-tertiary" />
      </PublicCard>
    );
  }
  if (reviewQuery.isError) {
    return <HiringLinkError error={reviewQuery.error} onRetry={() => reviewQuery.refetch()} />;
  }

  return (
    <>
      <PublicCard className="flex flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl leading-6.5 font-semibold text-label">Review and sign</h1>
          <p className="text-sm font-medium text-label-tertiary">
            Check your answers, then sign to send your application to {carrierName}.
          </p>
        </div>
        <ReviewFindings review={reviewQuery.data} onJump={onJump} />
        <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3 md:p-4">
          <h2 className="text-sm font-semibold text-label">Applicant certification</h2>
          <p className="text-sm font-medium text-label-secondary">
            {reviewQuery.data.certification_text}
          </p>
          <p className="text-sm font-medium text-label-secondary">
            {reviewQuery.data.authorization_text}
          </p>
        </div>
        <SignForm
          token={token}
          review={reviewQuery.data}
          afterSaves={afterSaves}
          onConflict={onConflict}
          onSigned={onSigned}
        />
      </PublicCard>
      <div>
        <Button
          type="button"
          variant="ghost"
          onClick={onBack}
          className="h-11 rounded-xl px-3 text-label-secondary hover:bg-surface"
        >
          <IconChevronLeft className="size-5" />
          Back to the form
        </Button>
      </div>
    </>
  );
}

function ReviewFindings({
  review,
  onJump,
}: {
  review: ApplicationReview;
  onJump: (page: number) => void;
}) {
  const invalid = review.invalid ?? [];
  const blocked = review.missing_count > 0 || review.problems.length > 0 || invalid.length > 0;

  return (
    <div className="flex flex-col gap-3">
      {review.missing_count > 0 ? (
        <FindingBox
          tone="red"
          title={`${review.missing_count} required answer${review.missing_count === 1 ? "" : "s"} missing`}
          description="Fill these in before you sign. Select a page to go straight to it."
        >
          {review.missing.map((group) => (
            <PageFinding
              key={group.page}
              page={group.page}
              title={group.title}
              onJump={onJump}
              items={group.fields.map((field) => ({ key: field.key, text: field.label }))}
            />
          ))}
        </FindingBox>
      ) : null}

      {review.problems.length > 0 || invalid.length > 0 ? (
        <FindingBox
          tone="red"
          title="Fix these before you sign"
          description="Select a page to go straight to it."
        >
          {groupByPage([
            ...review.problems.map((problem, index) => ({
              page: problem.page,
              title: problem.title,
              key: `problem-${index}`,
              text: problem.message,
            })),
            ...invalid.map((item) => ({
              page: item.page,
              title: item.title,
              key: item.key,
              text: `${item.label}: ${item.message}`,
            })),
          ]).map((group) => (
            <PageFinding key={group.page} {...group} onJump={onJump} />
          ))}
        </FindingBox>
      ) : null}

      {!blocked ? (
        <p className="flex items-center gap-2 rounded-2xl border border-accent-green/30 bg-accent-green/5 p-3 text-sm font-medium text-label">
          <IconCheckCircle className="size-5 shrink-0 text-accent-green" />
          Every required answer is filled in.
        </p>
      ) : null}

      {review.warnings.length > 0 ? (
        <FindingBox
          tone="orange"
          title="Worth a second look"
          description="These don't stop you from signing."
        >
          {groupByPage(
            review.warnings.map((warning) => ({
              page: warning.page,
              title: `Page ${warning.page}`,
              key: warning.key,
              text: warning.message,
            })),
          ).map((group) => (
            <PageFinding key={group.page} {...group} onJump={onJump} />
          ))}
        </FindingBox>
      ) : null}
    </div>
  );
}

const groupByPage = (items: { page: number; title: string; key: string; text: string }[]) => {
  const pages = new Map<
    number,
    { page: number; title: string; items: { key: string; text: string }[] }
  >();
  for (const item of items) {
    const group = pages.get(item.page) ?? { page: item.page, title: item.title, items: [] };
    group.items.push({ key: item.key, text: item.text });
    pages.set(item.page, group);
  }
  return [...pages.values()].sort((a, b) => a.page - b.page);
};

function FindingBox({
  tone,
  title,
  description,
  children,
}: {
  tone: "red" | "orange";
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border p-3 md:p-4",
        tone === "red"
          ? "border-accent-red/30 bg-accent-red/5"
          : "border-accent-orange/30 bg-accent-orange/5",
      )}
    >
      <div className="flex items-start gap-2">
        <IconAlertTriangle
          className={cn(
            "mt-0.5 size-5 shrink-0",
            tone === "red" ? "text-accent-red" : "text-accent-orange",
          )}
        />
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold text-label">{title}</h2>
          <p className="text-sm font-medium text-label-secondary">{description}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function PageFinding({
  page,
  title,
  items,
  onJump,
}: {
  page: number;
  title: string;
  items: { key: string; text: string }[];
  onJump: (page: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1 border-t border-line pt-2">
      <button
        type="button"
        onClick={() => onJump(page)}
        className="flex min-h-9 items-center gap-1.5 self-start text-sm font-semibold text-primary hover:underline"
      >
        Page {page} · {title}
        <IconArrowRight className="size-4" />
      </button>
      <ul className="flex list-disc flex-col gap-0.5 pl-5 text-sm font-medium text-label-secondary">
        {items.map((item) => (
          <li key={item.key}>{item.text}</li>
        ))}
      </ul>
    </div>
  );
}

function SignForm({
  token,
  review,
  afterSaves,
  onConflict,
  onSigned,
}: {
  token: string;
  review: ApplicationReview;
  afterSaves: () => Promise<unknown>;
  onConflict: (error: unknown) => void;
  onSigned: (result: SignedRead) => void;
}) {
  const nameId = useId();
  const form = useForm<SignValues>({
    resolver: zodResolver(signSchema),
    defaultValues: { intent: false, typedSignature: "" },
  });
  // The server refuses a blank name too (422) — shown on the field, like ours.
  const sign = useSignApplicationMutation(token, {
    afterSaves,
    onConflict,
    onNameRefused: (message) =>
      form.setError("typedSignature", { type: "server", message }, { shouldFocus: true }),
  });
  const intent = form.watch("intent");
  const nameError = form.formState.errors.typedSignature?.message;

  const submit = form.handleSubmit(({ typedSignature }) =>
    sign.mutate(
      { certificationVersion: review.certification_version, typedSignature: typedSignature.trim() },
      { onSuccess: onSigned },
    ),
  );

  const hint = review.can_sign
    ? intent
      ? null
      : "Tick the box above to sign."
    : review.missing_count > 0
      ? `Fill in ${review.missing_count} missing answer${review.missing_count === 1 ? "" : "s"} to sign.`
      : "Fix the answers listed before you sign.";

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <div
        className={cn(
          "overflow-hidden rounded-2xl border border-line",
          !review.can_sign && "opacity-60",
        )}
      >
        <Controller
          control={form.control}
          name="intent"
          render={({ field }) => (
            <ConsentCheckRow
              checked={field.value}
              disabled={!review.can_sign || sign.isPending}
              onCheckedChange={field.onChange}
            >
              {review.signature_text}
            </ConsentCheckRow>
          )}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={nameId} className="text-sm font-medium text-label-secondary">
          Type your full name
        </label>
        <Input
          id={nameId}
          autoComplete="name"
          disabled={!review.can_sign || sign.isPending}
          aria-invalid={Boolean(nameError) || undefined}
          {...form.register("typedSignature")}
          className={INPUT_CLASS}
        />
        {nameError ? (
          <p role="alert" className="text-xs font-medium text-accent-red">
            {nameError}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" className="text-sm font-medium text-label-tertiary">
          {hint}
        </p>
        <Button
          type="submit"
          disabled={!review.can_sign || !intent || sign.isPending}
          className="h-12 w-full rounded-full px-6 text-base font-semibold shadow-none sm:w-auto"
        >
          {sign.isPending ? <Spinner className="size-4" /> : null}
          Sign and submit
        </Button>
      </div>
    </form>
  );
}
