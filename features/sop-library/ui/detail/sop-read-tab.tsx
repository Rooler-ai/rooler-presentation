"use client";

import type { ComponentType, SVGProps } from "react";

import {
  SopDocumentBody,
  sopEditHref,
  sopReadState,
  sopVersionLabel,
  useSopDocument,
  type SopDetail,
} from "@/entities/sop";
import { formatDate, formatServerDateTime } from "@/shared/lib/format";
import { ReportingBoundary, ScopedLink } from "@/shared/ui";
import { DetailTabColumns } from "@/shared/ui/activity-feed";
import { Button } from "@/shared/ui/components/button";
import {
  IconAlertTriangle,
  IconCalendar,
  IconClock,
  IconClockFastForward,
  IconInfoCircle,
} from "@/shared/ui/icons";

import { SopAcknowledgeCard } from "./sop-acknowledge-card";
import { SopAttachmentsSection } from "./sop-attachments-section";
import { SopLanguageBar } from "./sop-language-bar";
import { SopReadRail } from "./sop-read-rail";
import { SopRelatedSection } from "./sop-related-section";

/** A one-line notice above the text (an upcoming version, a retired SOP) — white on the page's grey. */
function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-label"
    >
      <IconInfoCircle className="mt-0.5 size-4 shrink-0 text-label-secondary" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** The version's attachments and what the SOP links to — each its own boundary, so a crash keeps the text. */
function SopExtras({ sop }: { sop: SopDetail }) {
  return (
    <>
      <ReportingBoundary name="sop-attachments" variant="compact" fallbackClassName="h-24">
        <SopAttachmentsSection sop={sop} />
      </ReportingBoundary>
      <ReportingBoundary name="sop-related" variant="compact" fallbackClassName="h-24">
        <SopRelatedSection sop={sop} />
      </ReportingBoundary>
    </>
  );
}

function MetaItem({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon className="size-3.5 shrink-0 text-label-tertiary" aria-hidden />
      <dt className="text-label-tertiary">{label}</dt>
      <dd className="text-label">{value}</dd>
    </div>
  );
}

/**
 * The Read tab (Figma 7681:119843): the text on the page's grey, 720px wide
 * in the middle, and the rail (`SopReadRail` — Details, "On this page",
 * Acknowledgments) on the right; from `xl` each scrolls on its own, below it
 * the rail comes under the text.
 *
 * Above the text: the language picker (`SopLanguageBar`), the 382.601(b)
 * topics the drug and alcohol policy materials may not cover (editors — a
 * warning, never a block), a retired SOP's notice and a scheduled version's.
 * The version in effect (`current_html`) reads as a document: its opening
 * `<h1>` as the title (the SOP's name when it has none), when the SOP was
 * created and when the text in effect was published, a rule, the text; then
 * the reader's own acknowledgment when they are asked for one, the version's
 * attachments and what the SOP links to. A first version published for a
 * later date has no text yet — "Takes effect {date}"; with nothing published,
 * an empty state (and, for an editor, the way into the editor).
 */
export function SopReadTab({
  sop,
  onLanguageChange,
}: {
  sop: SopDetail;
  /** `null` = the SOP's own language. */
  onLanguageChange: (language: string | null) => void;
}) {
  const state = sopReadState(sop);
  const doc = useSopDocument(state.kind === "current" ? state.html : null);
  const retired = sop.status === "retired";
  const gaps = sop.regulatory_gaps ?? [];
  const upcoming = state.kind === "current" ? state.upcoming : null;
  // The text's last change is its version's publication; the SOP row's own
  // `updated_at` also moves with its settings and audience.
  const lastUpdated = sop.current_version?.published_at ?? sop.updated_at;

  const notices =
    gaps.length > 0 || retired || upcoming ? (
      <div className="flex flex-col gap-2">
        {gaps.length > 0 ? (
          <p
            role="status"
            className="flex items-start gap-2 rounded-xl border border-accent-orange/30 bg-surface px-3 py-2 text-sm text-label"
          >
            <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-orange" aria-hidden />
            <span>
              May not cover: {gaps.join("; ")}. Check the text covers these 49 CFR 382.601(b)
              topics; this doesn&apos;t stop it from being published.
            </span>
          </p>
        ) : null}
        {retired ? (
          <Notice>
            Retired{sop.retired_at ? ` on ${formatDate(sop.retired_at)}` : ""}
            {sop.retired_reason ? `: ${sop.retired_reason}` : "."} It can no longer be edited — copy
            it to start a new SOP.
          </Notice>
        ) : null}
        {upcoming ? (
          <Notice>
            {sopVersionLabel(upcoming)} takes effect on {formatDate(upcoming.effective_from)}. Until
            then this version applies.
          </Notice>
        ) : null}
      </div>
    ) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
      <DetailTabColumns className="pt-1" rail={<SopReadRail sop={sop} sections={doc.sections} />}>
        <div className="flex justify-center px-4 pt-8 pb-12">
          <article className="flex w-full max-w-180 min-w-0 flex-col gap-5">
            <SopLanguageBar sop={sop} onLanguageChange={onLanguageChange} />
            {notices}

            {state.kind === "current" ? (
              <>
                <header className="flex flex-col gap-3">
                  <h1 className="text-2xl/8 font-semibold break-words text-label">
                    {doc.title ?? sop.title}
                  </h1>
                  <dl className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs/4 font-medium">
                    <MetaItem
                      icon={IconCalendar}
                      label="Created"
                      value={formatServerDateTime(sop.created_at)}
                    />
                    <MetaItem
                      icon={IconClock}
                      label="Last updated"
                      value={formatServerDateTime(lastUpdated)}
                    />
                  </dl>
                </header>
                <div className="h-px w-full bg-line" />
                {doc.content ? (
                  <SopDocumentBody content={doc.content} />
                ) : (
                  <p className="text-sm text-label-secondary">This version has no text.</p>
                )}
                <SopAcknowledgeCard sop={sop} />
                <SopExtras sop={sop} />
              </>
            ) : state.kind === "upcoming" ? (
              <div className="flex flex-col items-center gap-2 py-12 text-center">
                <IconClockFastForward className="size-6 text-label-secondary" aria-hidden />
                <p className="text-base font-medium text-label">
                  Takes effect {formatDate(state.upcoming.effective_from)}
                </p>
                <p className="max-w-md text-sm text-label-secondary">
                  {sopVersionLabel(state.upcoming)} is published for a later date. Readers see it
                  from that day.
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <p className="text-base font-medium text-label">Nothing published yet</p>
                <p className="max-w-md text-sm text-label-secondary">
                  {sop.can_edit && !retired
                    ? "Write the first version in the editor and publish it when it's ready."
                    : "This SOP has no published version yet."}
                </p>
                {sop.can_edit && !retired ? (
                  <Button
                    asChild
                    variant="outline"
                    className="h-9 rounded-[10px] border-line bg-surface shadow-none"
                  >
                    <ScopedLink href={sopEditHref(sop.uuid)}>Open the editor</ScopedLink>
                  </Button>
                ) : null}
              </div>
            )}
            {state.kind !== "current" && sop.can_edit && !retired ? <SopExtras sop={sop} /> : null}
          </article>
        </div>
      </DetailTabColumns>
    </div>
  );
}
