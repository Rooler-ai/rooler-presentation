"use client";

import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary, ScopedLink } from "@/shared/ui";
import { IconAlertTriangle, IconArrowNarrowRight, IconXCircle } from "@/shared/ui/icons";

import { useLiabilityQuery } from "../../hooks/use-liability";
import { liabilityBannerLines } from "../../lib/liability";
import { LIABILITY_TONE_CARD_CLASS, LIABILITY_TONE_TEXT_CLASS } from "./liability-ui";

export interface LiabilityAlertBannerProps {
  className?: string;
}

/**
 * The FMCSA liability watch on other screens (Safety · Compliance): one line per blocking or
 * open state with a link to the watch. Renders nothing without `fleet_insurance:read`, while
 * loading, on an error, or when there is nothing to tell (active / not watched without items).
 */
export function LiabilityAlertBanner(props: LiabilityAlertBannerProps) {
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  if (!canRead) return null;
  return (
    <ReportingBoundary name="liability-alert-banner" fallback={null}>
      <LiabilityAlertBannerBody {...props} />
    </ReportingBoundary>
  );
}

function LiabilityAlertBannerBody({ className }: LiabilityAlertBannerProps) {
  const { data } = useLiabilityQuery();
  if (!data) return null;
  const lines = liabilityBannerLines(data);
  if (lines.length === 0) return null;

  const tone = lines.some((l) => l.tone === "bad") ? "bad" : "warn";
  const href = `/fleet/insurance?tab=liability`;

  return (
    <div
      role={tone === "bad" ? "alert" : "status"}
      className={cn(
        "flex flex-col gap-1.5 rounded-xl border px-4 py-3",
        LIABILITY_TONE_CARD_CLASS[tone],
        className,
      )}
    >
      {lines.map((line) => {
        const Icon = line.tone === "bad" ? IconXCircle : IconAlertTriangle;
        return (
          <div key={line.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span
              className={cn(
                "flex min-w-0 items-center gap-2 font-medium",
                LIABILITY_TONE_TEXT_CLASS[line.tone],
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {line.text}
            </span>
            <ScopedLink
              href={href}
              className="ml-auto flex items-center gap-1 text-label hover:underline"
            >
              Open the liability watch <IconArrowNarrowRight className="size-3.5" aria-hidden />
            </ScopedLink>
          </div>
        );
      })}
    </div>
  );
}
