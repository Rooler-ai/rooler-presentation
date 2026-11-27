"use client";

import type { FormPage } from "@/shared/api/generated/models";
import { DisclosureSection } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconInfoCircle } from "@/shared/ui/icons";
import { SettingsSection, SettingsSectionNotice } from "@/shared/ui/settings-page";

import { useApplicationFormQuery } from "../../hooks/use-hiring-forms";
import { fieldTypeLabel, pageFieldSummary, previewFields } from "../../lib/hiring-forms";

function ApplicationPagePreview({ page }: { page: FormPage }) {
  const fields = previewFields(page);
  return (
    <DisclosureSection
      title={
        <span className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left">
          <span className="min-w-0 truncate">
            {page.number}. {page.title}
          </span>
          <span className="shrink-0 text-xs font-normal text-label-secondary">
            {pageFieldSummary(page)}
          </span>
        </span>
      }
    >
      {page.intro ? <p className="text-sm text-label-secondary">{page.intro}</p> : null}
      {fields.length === 0 ? (
        <p className="text-sm text-label-secondary">No questions on this page.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {fields.map((field) => (
            <li
              key={field.key}
              className={
                field.group
                  ? "flex items-start justify-between gap-3 py-1.5 pl-4"
                  : "flex items-start justify-between gap-3 py-1.5"
              }
            >
              <span className="min-w-0 text-sm text-label">
                {field.label}
                {field.show_if ? (
                  <span className="text-label-tertiary"> · only when asked</span>
                ) : null}
              </span>
              <span className="shrink-0 text-xs leading-5 text-label-secondary">
                {fieldTypeLabel(field.type)}
                {field.required ? " · required" : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </DisclosureSection>
  );
}

/**
 * Application form (guide 04): a read-only preview of the 16-page DOT application
 * (49 CFR 391.21) — each page with the questions it asks. The definition is fixed;
 * pages can't be turned off yet.
 */
export function ApplicationFormSection() {
  const query = useApplicationFormQuery();
  const definition = query.data;

  return (
    <SettingsSection
      id="hiring-application-form"
      title="Application form"
      description={
        definition
          ? `The ${definition.page_count}-page employment application candidates fill in. Same for every position type.`
          : "The employment application candidates fill in. Same for every position type."
      }
      notice={
        <SettingsSectionNotice icon={<IconInfoCircle aria-hidden />}>
          The application follows the federal requirements (49 CFR 391.21). Pages can’t be turned
          off or changed yet.
        </SettingsSectionNotice>
      }
      bodyClassName="gap-2 divide-y-0 p-3"
    >
      {query.isPending ? (
        <div className="flex flex-col gap-2" aria-busy>
          <Skeleton className="h-10 rounded-xl" />
          <Skeleton className="h-10 rounded-xl" />
          <Skeleton className="h-10 rounded-xl" />
        </div>
      ) : query.isError || !definition ? (
        <CompactErrorFallback
          message="Couldn't load the application form."
          onRetry={() => void query.refetch()}
        />
      ) : (
        definition.pages.map((page) => <ApplicationPagePreview key={page.number} page={page} />)
      )}
    </SettingsSection>
  );
}
