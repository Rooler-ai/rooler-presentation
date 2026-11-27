"use client";

import { useEffect } from "react";

import { Spinner } from "@/shared/ui/components/spinner";
import { PublicCard } from "@/shared/ui/public-page";

import { useReferralLandingQuery } from "../hooks/use-referral-landing-query";
import type { PublicReferralCompany } from "../model/types";
import { ReferralCompanyPicker } from "./referral-company-picker";
import { ReferralInvalid } from "./referral-invalid";
import { ReferralLandingHeader } from "./referral-landing-header";

/** `/hiring/apply/{uuid}?ref={code}` — our own front-end route for that company's Quick apply. */
const quickApplyHref = (company: PublicReferralCompany, code: string) =>
  `/hiring/apply/${company.uuid}?ref=${encodeURIComponent(code)}`;

/**
 * Public referral landing (`/r/{code}`, handoff "Quick apply, Add candidate,
 * referral links" 2026-11-06, migration `0051_hiring_intake`). "Which
 * company?" lists `companies`; with one entry the question is skipped and the
 * visitor goes straight to that company's Quick apply, keeping `?ref=`.
 * Unauthenticated end-to-end.
 */
export function ReferralApplyPage({ code }: { code: string }) {
  const landingQuery = useReferralLandingQuery(code);

  const renderBody = () => {
    if (landingQuery.isLoading) {
      return (
        <div className="flex items-center justify-center py-12">
          <Spinner className="size-6 text-label-tertiary" />
        </div>
      );
    }

    if (landingQuery.isError || !landingQuery.data) {
      return <ReferralInvalid />;
    }

    const landing = landingQuery.data;

    if (!landing.program_active) {
      return (
        <ReferralInvalid
          title="This program is not active"
          description="The referral program is currently closed. Please check back later."
        />
      );
    }

    const companies = landing.companies ?? [];
    const onlyCompany = companies.length === 1 ? companies[0] : undefined;
    if (companies.length === 0) {
      return (
        <ReferralInvalid
          title="Nothing to apply to right now"
          description="This company isn't taking referral applications at the moment."
        />
      );
    }

    return (
      <div className="flex flex-col gap-6">
        <ReferralLandingHeader landing={landing} />
        {onlyCompany ? (
          <AutoContinue company={onlyCompany} code={code} />
        ) : (
          <ReferralCompanyPicker companies={companies} code={code} />
        )}
      </div>
    );
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface-secondary px-4 py-10">
      <PublicCard className="w-full max-w-xl">{renderBody()}</PublicCard>
    </main>
  );
}

/** One company: skip the picker and go straight to its Quick apply. */
function AutoContinue({ company, code }: { company: PublicReferralCompany; code: string }) {
  const href = quickApplyHref(company, code);

  useEffect(() => {
    window.location.replace(href);
  }, [href]);

  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <Spinner className="size-5 text-label-tertiary" />
      <p className="text-sm font-medium text-label-tertiary">
        Taking you to {company.name}&rsquo;s application&hellip;
      </p>
      <a href={href} className="text-sm font-medium text-primary underline underline-offset-2">
        Continue
      </a>
    </div>
  );
}
