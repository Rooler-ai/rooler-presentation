"use client";

import React, { useMemo, useState, type ComponentType } from "react";

import { formatCallDuration } from "@/entities/voice-assistant";
import type {
  AppHrSchemasCandidateCandidateRead as CandidateRead,
  DuplicateRead,
} from "@/shared/api/generated/models";
import { formatBytes } from "@/shared/hooks/use-file-upload";
import {
  ActivityEntryCard,
  ActivityFeedList,
  ActivityFeedSection,
  type ActivityFeedItem,
} from "@/shared/ui/activity-feed";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  IconAttachment01,
  IconCheckCircle,
  IconClock,
  IconMail02,
  IconPhone,
} from "@/shared/ui/icons";

import { matchedFields } from "../candidate-duplicates-section";
import {
  ACTIVITY_CATEGORY_BY_KIND,
  type CandidateActivityCategory,
  type CandidateActivityEntry,
  type CandidateActivityKind,
} from "../../../../model/candidate-activity";
import { ActivityTranscript } from "./activity-transcript";
import { AiCallActivityDetails } from "./ai-call-activity-details";

export interface CandidateActivitySectionProps {
  candidate: Pick<CandidateRead, "full_name">;
  /** The candidate's duplicate records — the explainer under the title names them. */
  duplicates: DuplicateRead[];
  entries: CandidateActivityEntry[];
  isLoading: boolean;
  /** Older audit rows wait behind "Load more". */
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  /** `task:read` — without it there are no task cards and no "Tasks" filter. */
  showTasks: boolean;
  /** This page on the PEV tab — where an employer's answer's "Open PEV" leads. */
  pevHref: string;
  className?: string;
}

type ActivityFilter = "all" | CandidateActivityCategory;

const FILTERS: readonly { value: ActivityFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "conversations", label: "Conversations" },
  { value: "pipeline_steps", label: "Pipeline steps" },
  { value: "tasks", label: "Tasks" },
];

/** The glyph per kind (Figma 5526:78129) and what a screen reader hears for it. */
const KIND_GLYPH: Record<
  CandidateActivityKind,
  { icon: ComponentType<{ className?: string }>; label: string }
> = {
  call: { icon: IconPhone, label: "Call" },
  message: { icon: IconMail02, label: "Message" },
  task: { icon: IconCheckCircle, label: "Task" },
  step: { icon: IconClock, label: "Pipeline step" },
};

/** The tertiary line under an entry's title — a call's is built from its parts. */
const entryMeta = (entry: CandidateActivityEntry): string =>
  entry.kind === "call"
    ? [
        entry.direction === "outgoing" ? "Outgoing call" : "Incoming call",
        entry.duration_seconds ? formatCallDuration(entry.duration_seconds) : null,
        "by the assistant",
      ]
        .filter(Boolean)
        .join(" · ")
    : entry.meta;

/**
 * What a kind adds under the body text: a call's transcript (read when opened;
 * the newest call's starts open), a task's "Mike Torres · was due Oct 16"
 * line, an email's attachments (named only — Rooler keeps no copy to open), a
 * finished AI call try's summary, answers, flags and recording. Any other step
 * record has no call behind it, so no transcript there (Q6).
 */
const EntryExtras = ({
  entry,
  candidateName,
  openCallUuid,
}: {
  entry: CandidateActivityEntry;
  candidateName: string;
  openCallUuid: string | null;
}) => {
  if (entry.kind === "call" && entry.has_transcript)
    return (
      <ActivityTranscript
        callUuid={entry.call_uuid}
        live={entry.live}
        candidateName={candidateName}
        defaultOpen={entry.uuid === openCallUuid}
      />
    );
  if (entry.kind === "step" && entry.ai_call)
    return <AiCallActivityDetails detail={entry.ai_call} />;
  if (entry.kind === "task" && entry.due_line)
    return <p className="text-xs/4.5 font-medium text-label-tertiary">{entry.due_line}</p>;
  if (entry.kind === "message" && entry.attachments.length)
    return (
      <ul aria-label="Attachments" className="flex flex-wrap gap-1.5">
        {entry.attachments.map((file, index) => (
          <li
            key={`${file.filename}-${index}`}
            className="inline-flex h-6 max-w-full items-center gap-1 rounded-lg border border-line bg-surface px-2 text-xs/4.5 font-medium text-label-secondary"
          >
            <IconAttachment01 className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{file.filename}</span>
            {file.size ? (
              <span className="shrink-0 text-label-tertiary">{formatBytes(file.size, 0)}</span>
            ) : null}
          </li>
        ))}
      </ul>
    );
  return null;
};

const hasExtras = (entry: CandidateActivityEntry) =>
  (entry.kind === "call" && entry.has_transcript) ||
  (entry.kind === "step" && !!entry.ai_call) ||
  (entry.kind === "task" && !!entry.due_line) ||
  (entry.kind === "message" && entry.attachments.length > 0);

/**
 * "Marcus Reed has 2 other records that matched on the same email. This
 * profile can look empty while the details sit on one of those records."
 * (Figma 5469:91926) — only when there are duplicates.
 */
const duplicatesExplainer = (name: string, duplicates: DuplicateRead[]) => {
  if (duplicates.length === 0) return null;
  const matchedOn = matchedFields(duplicates);
  const records = duplicates.length === 1 ? "1 other record" : `${duplicates.length} other records`;
  return `${name} has ${records} that matched on the same ${matchedOn}. This profile can look empty while the details sit on one of those records.`;
};

/**
 * The Activity tab's main column (Figma 5469:91923): the title with the
 * duplicates explainer, the All / Conversations / Pipeline steps / Tasks
 * filter with counts (no Tasks without `task:read`), then the feed — a 32px glyph rail joined by 1px lines
 * beside one card per entry, newest first.
 */
export const CandidateActivitySection = React.memo(function CandidateActivitySection({
  candidate,
  duplicates,
  entries,
  isLoading,
  hasMore,
  isLoadingMore,
  onLoadMore,
  showTasks,
  pevHref,
  className,
}: CandidateActivitySectionProps) {
  const [selected, setFilter] = useState<ActivityFilter>("all");
  const filters = showTasks ? FILTERS : FILTERS.filter((item) => item.value !== "tasks");
  const filter = filters.some((item) => item.value === selected) ? selected : "all";

  const counts = useMemo(() => {
    const result: Record<ActivityFilter, number> = {
      all: entries.length,
      conversations: 0,
      pipeline_steps: 0,
      tasks: 0,
    };
    for (const entry of entries) result[ACTIVITY_CATEGORY_BY_KIND[entry.kind]] += 1;
    return result;
  }, [entries]);

  const visible = useMemo(
    () =>
      filter === "all"
        ? entries
        : entries.filter((entry) => ACTIVITY_CATEGORY_BY_KIND[entry.kind] === filter),
    [entries, filter],
  );

  const candidateName = candidate.full_name || "This candidate";
  const explainer = duplicatesExplainer(candidateName, duplicates);
  // Only the newest call with something said opens its transcript (and reads it) up front.
  const openCallUuid =
    visible.find((entry) => entry.kind === "call" && entry.has_transcript)?.uuid ?? null;
  const activeLabel = filters.find((item) => item.value === filter)?.label ?? "this filter";

  const items = useMemo<ActivityFeedItem[]>(
    () =>
      visible.map((entry) => {
        const glyph = KIND_GLYPH[entry.kind];
        return {
          key: entry.uuid,
          icon: glyph.icon,
          iconLabel: glyph.label,
          // The glyph's colour by state (Q7): primary, green once done, orange when it needs someone.
          tone: entry.tone,
          content: (
            <ActivityEntryCard
              title={entry.title}
              meta={entryMeta(entry)}
              tags={entry.tags}
              occurredAt={entry.occurred_at}
              text={entry.text}
              action={
                entry.kind === "step" && entry.opens_pev ? (
                  <Button variant="outline" className="h-9 rounded-xl px-3 text-primary" asChild>
                    <ScopedLink href={pevHref}>Open PEV</ScopedLink>
                  </Button>
                ) : null
              }
            >
              {hasExtras(entry) ? (
                <EntryExtras
                  entry={entry}
                  candidateName={candidateName}
                  openCallUuid={openCallUuid}
                />
              ) : null}
            </ActivityEntryCard>
          ),
        };
      }),
    [visible, pevHref, candidateName, openCallUuid],
  );

  return (
    <ActivityFeedSection
      subtitle={explainer}
      filters={filters.map((item) => ({ ...item, count: counts[item.value] }))}
      filter={filter}
      onFilterChange={setFilter}
      isLoading={isLoading}
      emptyText={
        visible.length === 0
          ? entries.length === 0
            ? "No activity yet."
            : `Nothing under ${activeLabel} yet.`
          : null
      }
      hasMore={hasMore}
      isLoadingMore={isLoadingMore}
      onLoadMore={onLoadMore}
      className={className}
    >
      <ActivityFeedList items={items} />
    </ActivityFeedSection>
  );
});
