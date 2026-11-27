"use client";

import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowRight, IconCheckCircle, IconInfoCircle } from "@/shared/ui/icons";

import { useAuthorizeShareMutation } from "../hooks/use-application-mutations";
import type { ApplicationStart } from "../model/application-form";
import { ConsentCheckRow } from "./consent-check-row";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * The start page: "Apply to [Carrier]", the existing-draft notice, how complete
 * the application is and its 16 pages, then the share authorization — ticking
 * it (once) creates the draft the form saves into.
 */
export function ApplicationStartCard({
  token,
  start,
  onContinue,
  onConflict,
}: {
  token: string;
  start: ApplicationStart;
  onContinue: () => void;
  /** 409 on the share: the text changed, or this link already signed. */
  onConflict: (error: unknown) => void;
}) {
  const [ticked, setTicked] = useState(start.share_authorized);
  const share = useAuthorizeShareMutation(token, { onConflict });
  const authorized = start.share_authorized;
  const { completeness } = start;

  const proceed = () => {
    if (authorized) {
      onContinue();
      return;
    }
    share.mutate(start.share_text_version, { onSuccess: onContinue });
  };

  return (
    <PublicCard className="flex flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-col gap-1 text-center">
        <h1 className="text-xl leading-6.5 font-semibold text-label md:text-2xl">
          Apply to {start.carrier_name}
        </h1>
        <p className="text-sm font-medium text-label-tertiary">
          Fill in your driver application once, then sign it to send it to {start.carrier_name}.
        </p>
      </div>

      {start.existing_unsigned ? (
        <div className="flex items-start gap-2 rounded-2xl border border-accent-blue/30 bg-accent-blue/5 p-3">
          <IconInfoCircle className="mt-0.5 size-5 shrink-0 text-accent-blue" />
          <div className="flex min-w-0 flex-col gap-0.5 text-sm">
            <span className="font-semibold text-label">
              You already have an application with {start.carrier_name}
            </span>
            <span className="font-medium text-label-secondary">
              It hasn&apos;t been signed yet. Continuing below completes that application. It
              won&apos;t create a second one.
            </span>
          </div>
        </div>
      ) : null}

      <section
        aria-labelledby="application-progress"
        className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-card p-3 md:p-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <h2 id="application-progress" className="text-base font-semibold text-label">
            Your application is {completeness.percent}% complete
          </h2>
          <span className="text-sm font-semibold text-accent-orange">
            {completeness.pages_left} page{completeness.pages_left === 1 ? "" : "s"} left
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Application complete"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completeness.percent}
          className="h-1.5 overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${Math.max(completeness.percent, 2)}%` }}
          />
        </div>
        <p className="text-sm font-medium text-label-secondary">
          This is what you will sign and what {start.carrier_name} receives. It takes about 15
          minutes. Your answers save as you go, so you can stop and come back with the same link.
        </p>
        <ul className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm font-medium text-label-secondary sm:grid-cols-2">
          {start.pages.map((page) => (
            <li key={page.number} className="flex items-center gap-2">
              {page.complete ? (
                <IconCheckCircle className="size-4 shrink-0 text-accent-green" aria-label="Done" />
              ) : (
                <span
                  aria-hidden
                  className={cn(
                    "size-4 shrink-0 rounded-full border-[1.5px]",
                    page.visited ? "border-accent-orange" : "border-label-quaternary",
                  )}
                />
              )}
              <span className={cn(page.complete && "text-label")}>{page.title}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="overflow-hidden rounded-2xl border border-line">
        <ConsentCheckRow
          checked={ticked}
          disabled={authorized || share.isPending}
          onCheckedChange={setTicked}
        >
          {start.share_text}
        </ConsentCheckRow>
      </div>

      <div className="flex flex-col items-center gap-2">
        <Button
          type="button"
          disabled={!ticked || share.isPending}
          onClick={proceed}
          className="h-12 w-full rounded-full text-base font-semibold shadow-none"
        >
          {share.isPending ? <Spinner className="size-4" /> : null}
          {start.existing_unsigned ? "Continue my application" : "Complete my application"}
          <IconArrowRight className="size-5" />
        </Button>
        <span className="text-center text-[13px] font-medium text-label-tertiary">
          You review your answers and sign at the end.
        </span>
      </div>

      {start.signed_in_as ? (
        <p className="text-center text-[13px] font-medium text-label-tertiary">
          Applying as {start.signed_in_as}
        </p>
      ) : null}
    </PublicCard>
  );
}
