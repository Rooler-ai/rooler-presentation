"use client";

import type { ReactNode } from "react";

import { useLatestDigestQuery } from "@/entities/mail-security";
import type { MailSecurityDigest } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsSection } from "@/shared/ui/settings-page";

import { cyberDefenseAdvisoryHref } from "../../model/tabs";
import { AdvisorySeverityBadge } from "../advisories/advisory-badges";
import { FlaggedMessage } from "../flagged-message";
import { VectorList } from "./vector-list";
import { WeekSummary } from "./week-summary";

export const FIRST_DIGEST_MESSAGE = "Your first weekly digest arrives on Monday.";

/**
 * The last Monday digest (`GET /mail-security/digests/latest`), told the way the
 * page tells this week — the answer and the strip — then that week's attack
 * types and advisories and, with `mail_security:read`, the most blocked domains
 * and one flagged message as an example. `{ digest: null }` until the first run.
 */
export function StatsLatestDigest() {
  const latest = useLatestDigestQuery();
  const digest = latest.data?.digest;

  return (
    <SettingsSection
      title="Last week's digest"
      description={
        digest
          ? `${formatDate(digest.week_start)} – ${formatDate(digest.week_end)}, as it was sent on Monday.`
          : undefined
      }
      bodyClassName="gap-6 p-4 divide-y-0"
    >
      {latest.isPending ? (
        <Skeleton className="h-[160px] w-full" />
      ) : latest.isError ? (
        <CompactErrorFallback
          message="Couldn't load the weekly digest."
          onRetry={() => void latest.refetch()}
        />
      ) : !digest ? (
        <p className="text-sm text-label-secondary">{FIRST_DIGEST_MESSAGE}</p>
      ) : (
        <DigestBody digest={digest} />
      )}
    </SettingsSection>
  );
}

function DigestBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="text-sm leading-5 font-medium text-label">{title}</h3>
      {children}
    </div>
  );
}

const EMPTY_LINE = "text-sm leading-5 text-label-secondary";

function DigestBody({ digest }: { digest: MailSecurityDigest }) {
  const canReadOrg = useCan(PERMISSIONS.MAIL_SECURITY_READ);
  const vectors = digest.top_vectors ?? [];
  const advisories = digest.advisories ?? [];
  const blockedDomains = digest.top_blocked_domains ?? [];
  const example = digest.example;

  return (
    <>
      <WeekSummary
        size="md"
        counts={digest.counts}
        released={digest.released_count}
        reported={digest.reported_count}
      />

      <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
        <DigestBlock title="Attack types">
          {vectors.length ? (
            <VectorList vectors={vectors} />
          ) : (
            <p className={EMPTY_LINE}>Nothing was flagged that week.</p>
          )}
        </DigestBlock>

        {canReadOrg ? (
          <DigestBlock title="Most blocked domains">
            {blockedDomains.length ? (
              <ul className="flex flex-col divide-y divide-line text-sm leading-5">
                {blockedDomains.map((domain) => (
                  <li key={domain.domain} className="flex justify-between gap-3 py-2 first:pt-0">
                    <span className="min-w-0 font-mono text-xs leading-5 break-all text-label">
                      {domain.domain}
                    </span>
                    <span className="shrink-0 tabular-nums text-label-secondary">
                      {domain.count.toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={EMPTY_LINE}>No domains were blocked that week.</p>
            )}
          </DigestBlock>
        ) : null}

        <DigestBlock title="Advisories that week">
          {advisories.length ? (
            <ul className="flex flex-col gap-2 text-sm leading-5">
              {advisories.map((advisory) => (
                <li key={advisory.uuid} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <ScopedLink
                    href={cyberDefenseAdvisoryHref(advisory.slug)}
                    className="min-w-0 font-medium text-link hover:underline"
                  >
                    {advisory.title}
                  </ScopedLink>
                  <AdvisorySeverityBadge severity={advisory.severity} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={EMPTY_LINE}>No advisories that week.</p>
          )}
        </DigestBlock>
      </div>

      {canReadOrg && example ? (
        <DigestBlock title="One of the flagged messages">
          <FlaggedMessage
            subject={example.subject}
            senderName={example.sender_name}
            senderDomain={example.sender_domain}
            reasons={example.reasons}
            className="max-w-2xl"
          />
        </DigestBlock>
      ) : null}
    </>
  );
}
