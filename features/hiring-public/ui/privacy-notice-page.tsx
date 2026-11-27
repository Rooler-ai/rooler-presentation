"use client";

import { Spinner } from "@/shared/ui/components/spinner";
import { PublicCard, PublicLinkError, type PublicLinkErrorCopy } from "@/shared/ui/public-page";

import { useQuickApplyPrivacyNoticeQuery } from "../hooks/use-quick-apply";
import { noticeParagraphs, PRIVACY_NOTICE_FALLBACK_TITLE } from "../model/privacy-notice";

const PRIVACY_NOTICE_ERROR_COPY: PublicLinkErrorCopy = {
  notFoundTitle: "This notice is not available",
  notFoundDescription: "Open it again from the application form, or ask the company for a copy.",
  goneTitle: "This notice is not available",
  goneFallback: "Ask the company for a copy.",
};

/**
 * The company's privacy notice ("How we use your information"), opened in a new tab
 * from the Quick apply form (`/hiring/apply/{company_uuid}/privacy-notice`). Shows the
 * current published version. Unauthenticated, like the form.
 */
export function QuickApplyPrivacyNoticePage({ companyUuid }: { companyUuid: string }) {
  const query = useQuickApplyPrivacyNoticeQuery(companyUuid);

  if (query.isPending) {
    return (
      <PublicCard className="flex justify-center py-12">
        <Spinner className="size-6 text-label-tertiary" />
      </PublicCard>
    );
  }
  if (query.isError) {
    return (
      <PublicLinkError
        error={query.error}
        onRetry={() => query.refetch()}
        copy={PRIVACY_NOTICE_ERROR_COPY}
      />
    );
  }

  const notice = query.data;
  const paragraphs = noticeParagraphs(notice.body);

  return (
    <PublicCard className="flex flex-col gap-4 px-6 py-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">
          {notice.title.trim() || PRIVACY_NOTICE_FALLBACK_TITLE}
        </h1>
        <p className="text-xs font-medium text-label-tertiary">Version {notice.version}</p>
      </div>
      <div className="flex flex-col gap-3 text-sm font-medium text-label-secondary">
        {paragraphs.map((paragraph, index) => (
          <p key={index} className="whitespace-pre-line">
            {paragraph}
          </p>
        ))}
      </div>
    </PublicCard>
  );
}
