"use client";

import Image from "next/image";

import type { PublicReferralLanding } from "../model/types";

/** Company branding + "you were invited by X" intro shown above the form. */
export function ReferralLandingHeader({ landing }: { landing: PublicReferralLanding }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      {landing.company_logo_url ? (
        <Image
          src={landing.company_logo_url}
          alt={landing.company_name}
          width={64}
          height={64}
          className="h-16 w-16 rounded-xl object-contain"
          unoptimized
        />
      ) : (
        <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-surface-secondary text-xl font-semibold text-label-tertiary">
          {landing.company_name.charAt(0).toUpperCase()}
        </div>
      )}

      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">{landing.company_name}</h1>
        {landing.referrer_first_name ? (
          <p className="text-sm font-medium text-label-tertiary">
            {landing.referrer_first_name} invited you to apply
          </p>
        ) : (
          <p className="text-sm font-medium text-label-tertiary">Apply to join the team</p>
        )}
      </div>
    </div>
  );
}
