// Deep: the barrel pulls the UI into vitest graphs.
import type { SopDetail, SopVersionBrief } from "@/entities/sop/model";
import type { AckRoster } from "@/shared/api/generated/models";
import { parseServerDateTime } from "@/shared/lib/format";

/** The anchors of the Read tab's sections after the text, for "On this page". */
export const SOP_ATTACHMENTS_ANCHOR = "sop-attachments";
export const SOP_RELATED_ANCHOR = "sop-related";

/** An SOP this reader may still change (an editor's, not retired). */
const editable = (sop: Pick<SopDetail, "can_edit" | "status">) =>
  sop.can_edit && sop.status !== "retired";

/** The Read tab's Attachments section shows: the version has some, or an editor may add them. */
export const sopShowsAttachments = (
  sop: Pick<SopDetail, "attachments" | "can_edit" | "status">,
): boolean => (sop.attachments?.length ?? 0) > 0 || editable(sop);

/** The Read tab's Related section shows: the SOP links somewhere, or an editor may add links. */
export const sopShowsRelated = (sop: Pick<SopDetail, "links" | "can_edit" | "status">): boolean =>
  (sop.links?.length ?? 0) > 0 || editable(sop);

/**
 * "On this page"'s current entry: the last section whose heading has
 * scrolled up to the reading line (`tops` — each heading's distance from the
 * top of what scrolls, in reading order; a missing heading is `Infinity`).
 * The first before any has; the last once the text is scrolled to its end,
 * where the last sections can never reach the line.
 */
export function pickActiveSection(tops: readonly number[], line: number, atEnd: boolean): number {
  if (tops.length === 0) return -1;
  if (atEnd) return tops.length - 1;
  let active = 0;
  tops.forEach((top, index) => {
    if (top <= line) active = index;
  });
  return active;
}

const PEOPLE_NOUNS = {
  driver: ["driver", "drivers"],
  staff: ["staff member", "staff members"],
  mixed: ["person", "people"],
} as const;

/** The rail's Acknowledgments card, from the roster. */
export interface SopAckProgress {
  signed: number;
  total: number;
  /** 0–100, for the bar. */
  percent: number;
  /** "18 of 24 drivers". */
  summary: string;
  /** "6 drivers haven't signed yet" / "Everyone has signed it". */
  remaining: string;
}

/**
 * "{signed} of {total} {who}" and who is left, for the version people must
 * acknowledge now. `who` names drivers or staff members when the roster
 * holds only one kind, people otherwise. `null` while no version asks for
 * acknowledgments or nobody is asked (the card hides).
 */
export function sopAckProgress(
  roster: Pick<AckRoster, "version" | "acknowledged_count" | "total" | "acknowledged" | "owed">,
): SopAckProgress | null {
  const total = Math.max(0, roster.total);
  if (roster.version == null || total === 0) return null;
  const signed = Math.min(Math.max(0, roster.acknowledged_count), total);
  const kinds = new Set([...roster.acknowledged, ...roster.owed].map((row) => row.kind));
  const nouns =
    kinds.size === 1 && kinds.has("driver")
      ? PEOPLE_NOUNS.driver
      : kinds.size === 1 && kinds.has("staff")
        ? PEOPLE_NOUNS.staff
        : PEOPLE_NOUNS.mixed;
  const noun = (count: number) => (count === 1 ? nouns[0] : nouns[1]);
  const left = total - signed;
  return {
    signed,
    total,
    percent: Math.round((signed / total) * 100),
    summary: `${signed} of ${total} ${noun(total)}`,
    remaining:
      left === 0
        ? "Everyone has signed it"
        : `${left} ${noun(left)} ${left === 1 ? "hasn't" : "haven't"} signed yet`,
  };
}

/** A version as the History rail lists it. */
type HistoryVersion = Pick<
  SopVersionBrief,
  "uuid" | "number" | "published_at" | "change_summary" | "published_by" | "effective_from"
>;

/** One day of the History rail: "Today", "Yesterday" or the date, and its versions newest first. */
export interface SopVersionDay<V extends HistoryVersion = HistoryVersion> {
  key: string;
  label: string;
  versions: V[];
}

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

/**
 * The History rail's list: the versions that match `query` ("v3" is that
 * version; other text is looked for in the number, what changed, who
 * published and the date as shown), grouped
 * by the day they were published in the reader's time, newest first.
 * `formatDay` renders a date that is neither today nor yesterday.
 */
export function sopVersionDays<V extends HistoryVersion>(
  versions: readonly V[],
  query: string,
  now: Date,
  formatDay: (publishedAt: string) => string,
): SopVersionDay<V>[] {
  const needle = query.trim().toLowerCase();
  const versionNumber = /^v(\d+)$/.exec(needle);
  const matches = versionNumber
    ? versions.filter((version) => version.number === Number(versionNumber[1]))
    : needle
      ? versions.filter((version) =>
          [
            String(version.number),
            version.change_summary ?? "",
            version.published_by?.full_name ?? "",
            formatDay(version.published_at),
          ].some((text) => text.toLowerCase().includes(needle)),
        )
      : [...versions];
  matches.sort((a, b) => b.number - a.number);

  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const days: SopVersionDay<V>[] = [];
  for (const version of matches) {
    const published = parseServerDateTime(version.published_at);
    const key = published ? dayKey(published) : "unknown";
    const label =
      key === today ? "Today" : key === yesterday ? "Yesterday" : formatDay(version.published_at);
    const last = days.at(-1);
    if (last && last.key === key) last.versions.push(version);
    else days.push({ key, label, versions: [version] });
  }
  return days;
}

/** A diff block's HTML opens with a heading (it takes a section's space above it). */
export const sopHtmlOpensWithHeading = (html: string | null | undefined): boolean =>
  /^\s*<h[1-4][\s>]/i.test(html ?? "");
