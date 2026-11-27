"use client";

import { useMemo, useState, type ComponentType, type SVGProps } from "react";

import {
  SopDocumentBody,
  SopHtml,
  countSopDiffChanges,
  sopDiffParams,
  sopVersionLabel,
  useSopDiffQuery,
  useSopDocument,
  useSopVersionQuery,
  useSopVersionsQuery,
  type SopDetail,
  type SopDiffBlock,
  type SopVersionBrief,
} from "@/entities/sop";
import { useUrlParam } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatServerDateTime } from "@/shared/lib/format";
import { CompactErrorFallback, ReportingBoundary, SearchField } from "@/shared/ui";
import { DetailTabColumns } from "@/shared/ui/activity-feed";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconCalendar, IconClock } from "@/shared/ui/icons";

import { sopHtmlOpensWithHeading, sopVersionDays } from "../../lib";
import { SopTranslationsSection } from "./sop-translations-section";

/** `?version=` — the version the History tab shows (the current one when absent). */
const VERSION_PARAM = "version";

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

/** A version card's second line: "Current version", "v4 · Fixed list numbering", "v7 · Takes effect …". */
function versionLine(version: SopVersionBrief, currentUuid: string | undefined): string {
  if (version.uuid === currentUuid) return "Current version";
  const label = sopVersionLabel(version);
  if (!version.in_effect) return `${label} · Takes effect ${formatDate(version.effective_from)}`;
  if (version.change_summary) return `${label} · ${version.change_summary}`;
  return version.number === 1 ? `${label} · First version` : label;
}

/** One version in the rail (Figma 7696:120508): when it was published, what it is, who published it. */
function VersionCard({
  version,
  currentUuid,
  selected,
  onSelect,
}: {
  version: SopVersionBrief;
  currentUuid: string | undefined;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex w-full flex-col gap-1 rounded-xl border border-line py-3 pr-3 pl-4 text-left",
        selected ? "bg-surface-card" : "bg-surface hover:bg-surface-secondary",
      )}
    >
      <span
        className={cn("text-sm/[18px] font-semibold", selected ? "text-primary" : "text-label")}
      >
        {formatServerDateTime(version.published_at)}
      </span>
      <span className="text-xs/4 break-words text-label-secondary">
        {versionLine(version, currentUuid)}
      </span>
      {version.published_by?.full_name ? (
        <span className="flex items-center gap-1.5 text-xs/4 font-medium text-label-secondary">
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-accent-green" />
          {version.published_by.full_name}
        </span>
      ) : null}
    </button>
  );
}

/**
 * The rail: "Version history" — a search, the versions by the day they were
 * published, the shown one highlighted — then, for editors, the
 * translations; "Highlight changes" stays at the bottom.
 */
function SopHistoryRail({
  sop,
  versions,
  isLoading,
  selectedUuid,
  onSelect,
  highlight,
  onHighlightChange,
}: {
  sop: SopDetail;
  versions: readonly SopVersionBrief[];
  isLoading: boolean;
  selectedUuid: string | null;
  onSelect: (uuid: string) => void;
  highlight: boolean;
  onHighlightChange: (value: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const now = useMemo(() => new Date(), []);
  const days = useMemo(
    () => sopVersionDays(versions, query, now, formatDate),
    [versions, query, now],
  );
  const currentUuid = sop.current_version?.uuid;

  return (
    <div className="flex flex-col bg-surface xl:min-h-full">
      <div className="flex flex-1 flex-col gap-3 px-4 pt-3 pb-4">
        <h2 className="text-lg/6 font-semibold text-label">Version history</h2>
        <SearchField
          value={query}
          onChange={setQuery}
          aria-label="Search versions"
          placeholder="Search versions"
          className="w-full"
        />
        {isLoading ? (
          <div className="flex flex-col gap-1">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
          </div>
        ) : days.length === 0 ? (
          <p className="py-6 text-center text-sm text-label-secondary">
            {versions.length === 0 ? "No versions yet." : `No version matches “${query.trim()}”.`}
          </p>
        ) : (
          days.map((day) => (
            <section key={day.key} aria-label={day.label} className="flex flex-col gap-1">
              <h3 className="text-xs/4 font-semibold text-label-secondary">{day.label}</h3>
              <ul className="flex flex-col gap-1">
                {day.versions.map((version) => (
                  <li key={version.uuid}>
                    <VersionCard
                      version={version}
                      currentUuid={currentUuid}
                      selected={version.uuid === selectedUuid}
                      onSelect={() => onSelect(version.uuid)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        {sop.can_edit ? (
          <div className="mt-3 border-t border-line pt-4">
            <ReportingBoundary name="sop-translations" variant="compact" fallbackClassName="h-24">
              <SopTranslationsSection sop={sop} />
            </ReportingBoundary>
          </div>
        ) : null}
      </div>
      <label className="sticky bottom-0 flex cursor-pointer items-center gap-2.5 border-t border-line bg-surface p-4 text-sm/5 font-medium text-label">
        <Checkbox
          checked={highlight}
          onCheckedChange={(value) => onHighlightChange(value === true)}
        />
        Highlight changes
      </label>
    </div>
  );
}

/** A changed block's frame: added green, removed red and faded — tokens only. */
function Marked({ tone, children }: { tone: "added" | "removed"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-lg border-l-2 py-1 pr-2 pl-3",
        tone === "added"
          ? "border-accent-green bg-accent-green/10"
          : "border-accent-red bg-accent-red/5 line-through decoration-accent-red/60 opacity-70",
      )}
    >
      <span className="sr-only">{tone === "added" ? "Added:" : "Removed:"}</span>
      {children}
    </div>
  );
}

function ChangeBlock({ block }: { block: SopDiffBlock }) {
  const space = sopHtmlOpensWithHeading(block.after_html ?? block.before_html) ? "pt-2" : undefined;
  if (block.change === "same") {
    return <SopHtml variant="document" html={block.after_html} className={space} />;
  }
  const before =
    block.change !== "added" ? (
      <Marked tone="removed">
        <SopHtml variant="document" html={block.before_html} />
      </Marked>
    ) : null;
  const after =
    block.change !== "removed" ? (
      <Marked tone="added">
        <SopHtml variant="document" html={block.after_html} />
      </Marked>
    ) : null;
  return (
    <div data-block-id={block.block_id} className={cn("flex flex-col gap-1", space)}>
      {before}
      {after}
    </div>
  );
}

/**
 * The version's text with what changed since the one before it marked in
 * place (`GET …/diff`): removed blocks struck through in red, added ones in
 * green, a changed block as its old text over its new one. The opening
 * `<h1>`, already the title above, is left out when it did not change.
 */
function SopVersionChanges({ blocks, hasTitle }: { blocks: SopDiffBlock[]; hasTitle: boolean }) {
  const first = blocks[0];
  const shown =
    hasTitle && first?.change === "same" && /^\s*<h1[\s>]/i.test(first.after_html ?? "")
      ? blocks.slice(1)
      : blocks;
  return (
    <div className="flex flex-col gap-3">
      {shown.map((block) => (
        <ChangeBlock key={block.block_id} block={block} />
      ))}
    </div>
  );
}

/**
 * The History tab (Figma 7696:120508): the version picked in the rail —
 * the current one at first, `?version=` after — read as a document on the
 * page's grey, and the rail of every version. With "Highlight changes" on
 * (the default) the text marks what changed since the version before it.
 */
export function SopHistoryTab({ sop }: { sop: SopDetail }) {
  const versions = useSopVersionsQuery(sop.uuid);
  const rows = useMemo(() => versions.data ?? [], [versions.data]);
  const [versionParam, setVersionParam] = useUrlParam(VERSION_PARAM, { method: "replace" });
  const [highlight, setHighlight] = useState(true);

  const selected =
    rows.find((row) => row.uuid === versionParam) ??
    rows.find((row) => row.uuid === sop.current_version?.uuid) ??
    rows[0] ??
    null;
  const version = useSopVersionQuery(sop.uuid, selected?.uuid);
  const doc = useSopDocument(version.data?.html);
  const diffParams = useMemo(
    () => (selected ? sopDiffParams([selected.uuid], rows) : {}),
    [selected, rows],
  );
  const comparing = highlight && Boolean(selected) && (selected?.number ?? 1) > 1;
  const diff = useSopDiffQuery(sop.uuid, diffParams, comparing);
  const counts = comparing && diff.data ? countSopDiffChanges(diff.data.blocks) : null;
  const changed = counts ? counts.added + counts.changed + counts.removed > 0 : false;

  const rail = (
    <SopHistoryRail
      sop={sop}
      versions={rows}
      isLoading={versions.isLoading}
      selectedUuid={selected?.uuid ?? null}
      onSelect={(uuid) => setVersionParam(uuid === sop.current_version?.uuid ? null : uuid)}
      highlight={highlight}
      onHighlightChange={setHighlight}
    />
  );

  let body: React.ReactNode;
  if (versions.isError) {
    body = (
      <CompactErrorFallback
        message="Couldn't load the version history."
        onRetry={() => void versions.refetch()}
      />
    );
  } else if (!versions.isLoading && rows.length === 0) {
    body = (
      <p className="py-12 text-center text-sm text-label-secondary">
        No versions yet. Each publish adds one here.
      </p>
    );
  } else if (versions.isLoading || version.isLoading) {
    body = (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-3/4 rounded-md" />
        <Skeleton className="h-4 w-1/2 rounded-md" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  } else if (version.isError || !version.data) {
    body = (
      <CompactErrorFallback
        message="Couldn't load this version."
        onRetry={() => void version.refetch()}
      />
    );
  } else {
    const shown = version.data;
    body = (
      <>
        <header className="flex flex-col gap-3">
          <h1 className="text-2xl/8 font-semibold break-words text-label">
            {doc.title ?? sop.title}
          </h1>
          <dl className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs/4 font-medium">
            <MetaItem
              icon={IconCalendar}
              label="Effective"
              value={formatDate(shown.effective_from)}
            />
            <MetaItem
              icon={IconClock}
              label="Published"
              value={formatServerDateTime(shown.published_at)}
            />
          </dl>
          {highlight ? (
            <p className="text-xs text-label-secondary">
              {shown.number === 1
                ? "The first version — there is nothing before it to compare with."
                : counts
                  ? changed
                    ? `Since v${shown.number - 1}: ${counts.added} added · ${counts.changed} changed · ${counts.removed} removed`
                    : `The text did not change since v${shown.number - 1}.`
                  : null}
            </p>
          ) : null}
        </header>
        <div className="h-px w-full bg-line" />
        {comparing && diff.isLoading ? (
          <Skeleton className="h-64 rounded-xl" />
        ) : comparing && diff.isError ? (
          <CompactErrorFallback
            message="Couldn't compare it with the version before."
            onRetry={() => void diff.refetch()}
          />
        ) : comparing && diff.data && changed ? (
          <SopVersionChanges blocks={diff.data.blocks} hasTitle={Boolean(doc.title)} />
        ) : doc.content ? (
          <SopDocumentBody content={doc.content} />
        ) : (
          <p className="text-sm text-label-secondary">This version has no text.</p>
        )}
      </>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
      <DetailTabColumns className="pt-1" rail={rail}>
        <div className="flex justify-center px-4 pt-8 pb-12">
          <article className="flex w-full max-w-180 min-w-0 flex-col gap-5">{body}</article>
        </div>
      </DetailTabColumns>
    </div>
  );
}
