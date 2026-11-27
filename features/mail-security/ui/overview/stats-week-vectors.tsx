"use client";

import { useMailSecurityCurrentWeekQuery } from "@/entities/mail-security";
import type { MailSecurityMailSecurityStatsScope } from "@/shared/api/generated/models";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsSection } from "@/shared/ui/settings-page";

import { VectorList } from "./vector-list";

/**
 * How this week's flagged mail tried to get in — the top attack types against
 * their share the week before. Reads the same request as the opening card.
 */
export function StatsWeekVectors({
  scope,
  className,
}: {
  scope: MailSecurityMailSecurityStatsScope;
  className?: string;
}) {
  const week = useMailSecurityCurrentWeekQuery(scope);
  const vectors = week.data?.top_vectors ?? [];

  return (
    <SettingsSection
      title="Attack types this week"
      description="Flagged messages by what they were trying."
      className={className}
      bodyClassName="flex-1 p-4 divide-y-0"
    >
      {week.isPending ? (
        <Skeleton className="h-[160px] w-full" />
      ) : week.isError ? (
        <CompactErrorFallback
          message="Couldn't load the attack types."
          onRetry={() => void week.refetch()}
        />
      ) : vectors.length === 0 ? (
        <p className="text-sm leading-5 text-label-secondary">Nothing flagged this week.</p>
      ) : (
        <VectorList vectors={vectors} />
      )}
    </SettingsSection>
  );
}
