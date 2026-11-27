"use client";

import { useAdvisoryBySlugQuery } from "@/entities/mail-security";
import { formatDate } from "@/shared/lib/format";
import { isNotFoundError } from "@/shared/lib/errors";
import { ScopedLink } from "@/shared/ui";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconArrowLeft, IconShield02 } from "@/shared/ui/icons";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";
import { SettingsSection } from "@/shared/ui/settings-page";

import { cyberDefenseHref } from "../../model/tabs";
import { AdvisorySeverityBadge, AdvisoryVectorChip, advisoryScopeLabel } from "./advisory-badges";
import { AdvisoryBodyHtml } from "./advisory-body-html";
import { AdvisoryExample, hasAdvisoryExample } from "./advisory-example";

function BackLink() {
  return (
    <ScopedLink
      href={cyberDefenseHref("advisories")}
      className="inline-flex w-fit items-center gap-1.5 text-sm leading-5 font-medium text-label-secondary hover:text-label [&_svg]:size-4"
    >
      <IconArrowLeft aria-hidden />
      Advisories
    </ScopedLink>
  );
}

/**
 * One security advisory (`/{org}/cyber-defense/advisories/{slug}`,
 * where the advisory announcement links — loads with no `?company=`; mail
 * security is organization-level). A slug this organization cannot see reads
 * as not found.
 */
export function AdvisoryPage({ slug }: { slug: string }) {
  const query = useAdvisoryBySlugQuery(slug);
  const advisory = query.data;

  return (
    <SectionPage>
      <SectionPageHeader title="Cyber defense" />
      {/* A reading column: an advisory is text, and a line the width of the page is
          hard to follow. */}
      <div className="flex min-h-full w-full max-w-3xl flex-col gap-3 px-4 pt-4 pb-8">
        <BackLink />
        {query.isLoading ? (
          <div className="flex flex-col gap-3" aria-busy>
            <Skeleton className="h-14 w-2/3 rounded-lg" />
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : query.isError || !advisory ? (
          isNotFoundError(query.error) || !query.isError ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconShield02 aria-hidden />
                </EmptyMedia>
                <EmptyTitle>Advisory not found</EmptyTitle>
                <EmptyDescription>
                  It may have been withdrawn, or the link is wrong. The other advisories are on the
                  Advisories tab.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <CompactErrorFallback
              message="Couldn't load the advisory."
              onRetry={() => void query.refetch()}
            />
          )
        ) : (
          <article className="flex flex-col gap-3">
            {/* What kind of threat and whose word it is, then the title and the summary
                as the lead — the facts a reader needs before the body, not a table of them. */}
            <header className="flex flex-col gap-3 pt-1 pb-2">
              <div className="flex flex-wrap items-center gap-2">
                <AdvisorySeverityBadge severity={advisory.severity} />
                <AdvisoryVectorChip vector={advisory.attack_vector} />
                <span className="text-sm leading-5 text-label-secondary">
                  {advisoryScopeLabel(advisory.scope)} · {formatDate(advisory.published_at)}
                </span>
              </div>
              <h1 className="text-2xl/8 font-medium text-label">{advisory.title}</h1>
              {advisory.summary ? (
                <p className="text-base/6 text-label-secondary">{advisory.summary}</p>
              ) : null}
            </header>
            {advisory.body_html ? (
              <SettingsSection id="advisory-body" title="What to know" bodyClassName="p-4">
                <AdvisoryBodyHtml html={advisory.body_html} />
              </SettingsSection>
            ) : null}
            {advisory.example && hasAdvisoryExample(advisory.example) ? (
              <AdvisoryExample example={advisory.example} />
            ) : null}
          </article>
        )}
      </div>
    </SectionPage>
  );
}
