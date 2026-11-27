"use client";

import { useState } from "react";

import { sopEditHref, sopLanguageLabel, type SopDetail } from "@/entities/sop";
import { formatDate } from "@/shared/lib/format";
import { ReportingBoundary, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconEdit02, IconPlus, IconTranslate01 } from "@/shared/ui/icons";

import { sopTranslationRowDetail } from "../../lib";
import { AddSopTranslationDialog } from "./add-sop-translation-dialog";

interface Row {
  language: string;
  detail: string;
  behind: boolean;
  publishedAt: string | null;
  draft: boolean;
}

/**
 * Translations, in the History tab's rail under the versions, for the SOP's editors (backend
 * handoff 22, "Languages"): each published translation with the version it
 * was made from and a "Behind" badge when the SOP has a newer one; a
 * translation started but never published reads "Not published yet". "Edit"
 * opens the editor in that language; "Add a translation" starts one.
 */
export function SopTranslationsSection({ sop }: { sop: SopDetail }) {
  const [adding, setAdding] = useState(false);
  const editable = sop.can_edit && sop.status !== "retired";

  const published: Row[] = (sop.translations ?? []).map((row) => ({
    language: row.language,
    detail: sopTranslationRowDetail(row),
    behind: row.behind,
    publishedAt: row.published_at,
    draft: false,
  }));
  const drafted: Row[] = (sop.drafts ?? [])
    .filter(
      (draft) =>
        draft.language !== sop.source_language &&
        !published.some((row) => row.language === draft.language),
    )
    .map((draft) => ({
      language: draft.language,
      detail: "Not published yet",
      behind: false,
      publishedAt: null,
      draft: true,
    }));
  const rows = [...published, ...drafted];

  return (
    <section aria-labelledby="sop-translations-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <h2 id="sop-translations-title" className="text-lg/6 font-semibold text-label">
            Translations
          </h2>
          {editable ? (
            <Button
              type="button"
              variant="outline"
              className="h-8 shrink-0 gap-1.5 rounded-[10px] border-line px-3 shadow-none"
              onClick={() => setAdding(true)}
            >
              <IconPlus className="size-4" aria-hidden />
              Add a translation
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-label-secondary">
          A translation follows one published version. When a newer version is published, the
          translation is behind until it is translated again.
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-label-tertiary">
          Only in {sopLanguageLabel(sop.source_language)} so far.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
          {rows.map((row) => (
            <li key={row.language} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <IconTranslate01 className="size-4 shrink-0 text-label-tertiary" aria-hidden />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-2">
                  <span className="font-medium text-label">{sopLanguageLabel(row.language)}</span>
                  <span className="text-xs text-label-tertiary">{row.language}</span>
                  {row.behind ? (
                    <span className="rounded-md bg-accent-orange/10 px-1.5 text-xs font-medium text-accent-orange">
                      Behind
                    </span>
                  ) : null}
                </span>
                <span className="truncate text-xs text-label-secondary">
                  {row.detail}
                  {row.publishedAt ? ` · published ${formatDate(row.publishedAt)}` : ""}
                </span>
              </span>
              {editable ? (
                <Button
                  asChild
                  variant="outline"
                  className="h-8 shrink-0 gap-1.5 rounded-[10px] border-line px-3 shadow-none"
                >
                  <ScopedLink href={sopEditHref(sop.uuid, row.language)}>
                    <IconEdit02 className="size-4" aria-hidden />
                    Edit
                  </ScopedLink>
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <ReportingBoundary name="sop-add-translation">
          <AddSopTranslationDialog
            sop={sop}
            open
            onOpenChange={(open) => {
              if (!open) setAdding(false);
            }}
          />
        </ReportingBoundary>
      ) : null}
    </section>
  );
}
