"use client";

import { IconAlertTriangle } from "@/shared/ui/icons";

/** Shown when the referral code is missing/expired, the program is inactive, or nothing is open to apply to. */
export function ReferralInvalid({
  title = "This link is no longer available",
  description = "The referral link is invalid or has expired. Please ask for a new one.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card text-accent-orange">
        <IconAlertTriangle className="size-6" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg leading-6 font-semibold text-label">{title}</h2>
        <p className="text-sm font-medium text-label-tertiary">{description}</p>
      </div>
    </div>
  );
}
