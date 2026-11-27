"use client";

import { useState } from "react";

import { Spinner } from "@/shared/ui/components/spinner";
import { PublicCard } from "@/shared/ui/public-page";

import { useQuickApplyPageQuery } from "../hooks/use-quick-apply";
import { HiringLinkError } from "./hiring-link-error";
import { QuickApplyForm } from "./quick-apply-form";

/**
 * Quick apply (`/hiring/apply/{company_uuid}`, migration `0051_hiring_intake`):
 * the short form a new driver fills from a job post, an ad or a flyer QR. It
 * makes a New lead and nothing more — the full application and the consent
 * packet come later, from the recruiter's link. `src` is a tracked link's
 * slug, `ref` a referral code (credited only when it belongs to this
 * company's organization); both ride every call. Unauthenticated.
 */
export function QuickApplyPage({
  companyUuid,
  src,
  referralCode,
  position,
}: {
  companyUuid: string;
  src?: string | null;
  referralCode?: string | null;
  position?: string | null;
}) {
  const pageQuery = useQuickApplyPageQuery(companyUuid, { src, ref: referralCode });
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  if (pageQuery.isPending) {
    return (
      <PublicCard className="flex justify-center py-12">
        <Spinner className="size-6 text-label-tertiary" />
      </PublicCard>
    );
  }
  if (pageQuery.isError) {
    return <HiringLinkError error={pageQuery.error} onRetry={() => pageQuery.refetch()} />;
  }

  const landing = pageQuery.data;

  if (!landing.link_active) {
    return (
      <PublicCard className="flex flex-col items-center gap-2 px-6 py-10 text-center">
        <h1 className="text-xl leading-6.5 font-semibold text-label">This posting is closed</h1>
        <p className="text-sm font-medium text-label-tertiary">
          {landing.carrier_name} isn&rsquo;t taking applications from this link right now.
        </p>
      </PublicCard>
    );
  }

  if (sentMessage) {
    return (
      <PublicCard className="flex flex-col items-center gap-2 px-6 py-10 text-center">
        <h1 className="text-xl leading-6.5 font-semibold text-label">Thanks!</h1>
        <p className="text-sm font-medium text-label-tertiary">{sentMessage}</p>
      </PublicCard>
    );
  }

  return (
    <QuickApplyForm
      companyUuid={companyUuid}
      src={src}
      referralCode={referralCode}
      presetPosition={position}
      landing={landing}
      onSent={(message) => setSentMessage(message)}
    />
  );
}
