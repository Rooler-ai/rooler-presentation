"use client";

import { useMemo, useState, type ComponentType } from "react";

import type { IncidentFileActivityRead, IncidentFileRead } from "@/shared/api/generated/models";
import { useRecordTab } from "@/shared/hooks/use-record-tab";
import { downloadStoredFile, logger } from "@/shared/lib";
import { ScopedLink, showApiErrorToast } from "@/shared/ui";
import {
  ActivityEntryCard,
  ActivityFeedList,
  ActivityFeedSection,
  type ActivityFeedItem,
} from "@/shared/ui/activity-feed";
import { Button } from "@/shared/ui/components/button";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import {
  IconCalendar,
  IconClipboardCheck,
  IconCurrencyDollar,
  IconEdit02,
  IconFile05,
  IconFile06,
  IconFlag02,
  IconMail02,
  IconPhone,
  IconStar06,
} from "@/shared/ui/icons";

import {
  useIncidentFileActivityQuery,
  useIncidentFileAiSummary,
} from "../../hooks/use-incident-file-activity";
import {
  FILE_ACTIVITY_CHIPS,
  FILE_ACTIVITY_FILTER_PARAM,
  fileActivityChips,
  fileActivityEmptyText,
  fileActivityMatterLink,
  fileActivityMetaLine,
  fileActivityTags,
  fileActivityTone,
  fileFollowUpLine,
  type FileActivityChip,
} from "../../lib/file-activity";
import { AddFileActivityDialog } from "./add-file-activity-dialog";
import { FileAiSummaryCard } from "./file-ai-summary-card";

const CHIP_VALUES = FILE_ACTIVITY_CHIPS.map((chip) => chip.value);

/** The rail glyph per type and what a screen reader hears for it — the claim page's. */
const TYPE_GLYPH: Record<string, { icon: ComponentType<{ className?: string }>; label: string }> = {
  call: { icon: IconPhone, label: "Call" },
  email: { icon: IconMail02, label: "Email" },
  note: { icon: IconEdit02, label: "Note" },
  document: { icon: IconFile06, label: "Document" },
  follow_up: { icon: IconCalendar, label: "Follow-up" },
  stage: { icon: IconFlag02, label: "Stage change" },
  payment: { icon: IconCurrencyDollar, label: "Payment" },
  decision: { icon: IconClipboardCheck, label: "Decision" },
};
const SYSTEM_GLYPH = { icon: IconFile05, label: "Rooler" };

export interface IncidentFileActivityPanelProps {
  file: IncidentFileRead;
  /** May log entries (`claim:update` — the file's `can_edit`). Without it the feed is read-only. */
  canUpdate: boolean;
}

/**
 * The incident file's Activity tab (handoff 44 §2), in the claim page's
 * Activity design: "Analyze with AI" and "Add activity" by the title, the
 * chips with counts (All, Calls, Emails, Notes, Documents, Follow-ups, System
 * — an empty one is left out; the chosen one is `?activity=`), the AI summary
 * when asked for, then the feed, newest first, 50 at a time behind
 * "Load more". An entry on a claim (or a review's note) links to it.
 */
export function IncidentFileActivityPanel(props: IncidentFileActivityPanelProps) {
  return (
    <ReportingBoundary name="incident-file-activity" variant="compact">
      <ActivityPanel {...props} />
    </ReportingBoundary>
  );
}

function ActivityPanel({ file, canUpdate }: IncidentFileActivityPanelProps) {
  const { activeTab: chip, goToTab: setChip } = useRecordTab<FileActivityChip>(
    CHIP_VALUES,
    "all",
    FILE_ACTIVITY_FILTER_PARAM,
  );
  const activity = useIncidentFileActivityQuery(file.uuid, chip);
  const ai = useIncidentFileAiSummary(file.uuid);
  const [aiOpen, setAiOpen] = useState(false);
  // A new key per open remounts the dialog, so every Add activity starts empty.
  const [add, setAdd] = useState({ open: false, key: 0 });

  const pages = activity.data?.pages;
  const counts = pages?.[0]?.counts;
  const filters = useMemo(() => fileActivityChips(counts, chip), [counts, chip]);
  const items = useMemo<ActivityFeedItem[]>(
    () =>
      (pages ?? [])
        .flatMap((page) => page.items ?? [])
        .map((entry) => {
          const glyph = TYPE_GLYPH[entry.type] ?? SYSTEM_GLYPH;
          return {
            key: entry.uuid,
            icon: glyph.icon,
            iconLabel: glyph.label,
            tone: fileActivityTone(entry),
            content: <FileActivityEntry entry={entry} />,
          };
        }),
    [pages],
  );

  const analyze = () => {
    setAiOpen(true);
    ai.mutate();
  };

  return (
    <div className="flex flex-col gap-3 xl:min-h-full">
      {aiOpen ? (
        <FileAiSummaryCard
          data={ai.data}
          error={ai.error}
          pending={ai.isPending}
          onClose={() => {
            setAiOpen(false);
            ai.reset();
          }}
        />
      ) : null}
      <ActivityFeedSection
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="h-9 rounded-xl border-line px-3 text-label-secondary shadow-none"
              onClick={analyze}
              disabled={ai.isPending}
            >
              <IconStar06 className="size-4 text-accent-violet" aria-hidden />
              {ai.isPending ? "Analyzing…" : "Analyze with AI"}
            </Button>
            {canUpdate ? (
              <Button
                variant="outline"
                className="h-9 rounded-xl border-line px-3 text-primary shadow-none"
                onClick={() => setAdd((state) => ({ open: true, key: state.key + 1 }))}
              >
                Add activity
              </Button>
            ) : null}
          </div>
        }
        filters={filters}
        filter={chip}
        onFilterChange={setChip}
        isLoading={activity.isLoading}
        emptyText={
          activity.isError
            ? "Couldn’t load the activity."
            : items.length === 0 && !activity.isPlaceholderData
              ? fileActivityEmptyText(chip)
              : null
        }
        hasMore={Boolean(activity.hasNextPage)}
        isLoadingMore={activity.isFetchingNextPage}
        onLoadMore={() => void activity.fetchNextPage()}
        className="flex-1"
      >
        <ActivityFeedList items={items} />
      </ActivityFeedSection>
      {canUpdate ? (
        <AddFileActivityDialog
          key={add.key}
          file={file}
          open={add.open}
          onOpenChange={(open) => setAdd((state) => ({ ...state, open }))}
        />
      ) : null}
    </div>
  );
}

/**
 * One entry: title, "{type} · by {who}", Overdue and the time; the text, the
 * matter it is on (a link to the claim or the review), a follow-up's due line
 * and the attached files (each a button that saves it).
 */
function FileActivityEntry({ entry }: { entry: IncidentFileActivityRead }) {
  const matter = fileActivityMatterLink(entry);
  const dueLine = fileFollowUpLine(entry);
  const files = entry.files ?? [];

  const download = async (fileUuid: string) => {
    try {
      await downloadStoredFile(fileUuid);
    } catch (error) {
      logger.captureException(error, { source: "safety-incident-files/activity-file" });
      showApiErrorToast(error, "Couldn't download the file");
    }
  };

  return (
    <ActivityEntryCard
      title={entry.title}
      meta={fileActivityMetaLine(entry)}
      tags={fileActivityTags(entry)}
      occurredAt={entry.at}
      text={entry.body ?? ""}
    >
      {matter || dueLine || files.length > 0 ? (
        <>
          {matter ? (
            <ScopedLink
              href={matter.href}
              className="inline-flex h-6 items-center self-start rounded-lg border border-line bg-surface px-2 text-xs/5 font-medium whitespace-nowrap text-primary hover:bg-surface-secondary"
            >
              {matter.label}
            </ScopedLink>
          ) : null}
          {dueLine ? (
            <p className="text-xs/4.5 font-medium text-label-tertiary">{dueLine}</p>
          ) : null}
          {files.length > 0 ? (
            <ul aria-label="Files" className="flex flex-wrap gap-2">
              {files.map((file) => (
                <li key={file.uuid} className="min-w-0">
                  <button
                    type="button"
                    title="Download"
                    className="inline-flex h-9 max-w-full cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm/5 font-medium text-label-secondary hover:bg-surface-secondary"
                    onClick={() => void download(file.uuid)}
                  >
                    <IconFile06 className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">{file.name ?? "File"}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
    </ActivityEntryCard>
  );
}
