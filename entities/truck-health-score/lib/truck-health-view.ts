import type { HiddenItemCount, TruckHealthScoreRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import {
  SCORE_BAND_LABEL,
  scoreBandOf,
  scoreHistory,
  scoreOrNull,
  scoreProjection,
  scoreSources,
  type ScoreBreakdownItem,
  type ScoreBreakdownView,
} from "@/shared/ui/score-breakdown";

/**
 * Pure mapping of `GET /trucks/{uuid}/health-score` (`TruckHealthScoreRead`,
 * docs/guides/tasks/handoff/scores-frontend-handoff.md) onto the shared
 * breakdown. `components` is a detail object the handoff says not to build
 * against: it is never read here.
 */

/** A pulling-down item that has a page of its own; the UI turns it into an href. */
export type TruckHealthLink = {
  kind: "issue" | "work_order" | "maintenance" | "pti";
  uuid: string;
};

/** A pulling-down item as the backend sends it: `kind` + `source`, the rest per kind. */
type RawItem = { [key: string]: unknown };

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value : null;
const count = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const dateOf = (value: unknown) => {
  const raw = text(value);
  return raw ? formatDate(raw) : null;
};
const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(" · ") || null;

/** The link an item opens, for the kinds whose records have a page. */
export const truckHealthItemLink = (item: RawItem): TruckHealthLink | null => {
  const uuid = text(item.uuid);
  if (!uuid) return null;
  switch (item.kind) {
    case "issue":
    case "work_order":
    case "maintenance":
    case "pti":
      return { kind: item.kind, uuid };
    default:
      return null;
  }
};

/**
 * One item's row (handoff table, per `kind`); an unknown kind is a plain row
 * with its `title`. `sourceLabel` is the source's name from `sources[]`.
 */
export const truckHealthItemRow = (
  item: RawItem,
  sourceLabel: string | null,
): Pick<ScoreBreakdownItem, "text" | "meta"> => {
  const title = text(item.title);
  switch (item.kind) {
    case "issue":
    case "work_order": {
      const age = count(item.age_days);
      return {
        text: title ?? (item.kind === "issue" ? "Open issue" : "Open work order"),
        meta: join(
          item.kind === "issue" ? "Open issue" : "Open work order",
          age === null ? null : `open ${plural(age, "day", "days")}`,
        ),
      };
    }
    case "maintenance": {
      const due = dateOf(item.due_on);
      return { text: title ?? "Maintenance", meta: join("Overdue", due ? `due ${due}` : null) };
    }
    case "maintenance_record": {
      const done = dateOf(item.completed_on);
      return { text: title ?? "Maintenance", meta: join("Done late", done) };
    }
    case "fault": {
      const description = text(item.description);
      const severity = text(item.severity);
      const lastSeen = dateOf(item.last_seen_on);
      return {
        text: [title ? `Fault ${title}` : "Fault code", description].filter(Boolean).join(": "),
        meta: join(
          severity ? `${severity.charAt(0).toUpperCase()}${severity.slice(1)}` : null,
          item.is_open === true ? "still active" : lastSeen ? `last seen ${lastSeen}` : null,
        ),
      };
    }
    case "pti": {
      const on = dateOf(item.on);
      return { text: title ? `PTI found: ${title}` : "PTI found a problem", meta: on };
    }
    case "repeat_component": {
      const n = count(item.count);
      return {
        text: title ? `Repeat repairs: ${title}` : "Repeat repairs",
        meta: n === null ? sourceLabel : `${plural(n, "repair", "repairs")} recently`,
      };
    }
    case "repeat_fault": {
      const n = count(item.count);
      return {
        text: title ? `Fault ${title} keeps coming back` : "A fault keeps coming back",
        meta: n === null ? sourceLabel : `${plural(n, "time", "times")} recently`,
      };
    }
    default:
      return { text: title ?? "Other", meta: sourceLabel };
  }
};

/** `hidden[]` → one line: "2 more at another company". */
export const truckHealthHiddenLines = (hidden: readonly HiddenItemCount[] | null | undefined) => {
  const total = (hidden ?? []).reduce((sum, entry) => sum + (count(entry.count) ?? 0), 0);
  return total > 0 ? [`${total} more at another company`] : [];
};

/**
 * Truck health as the breakdown draws it: `--` with the reason while `score`
 * is null, the band read from `band`, the sources with data by `weight_used`
 * (those without as "No data yet"), what pulls it down per `kind` (linked
 * where the record has a page — `hrefOf` resolves it), what this user can't
 * see as a count, the projection as changes, 12 months and `notes[]`.
 */
export function truckHealthView(
  read: TruckHealthScoreRead,
  hrefOf: (link: TruckHealthLink) => string | null = () => null,
): ScoreBreakdownView {
  const score = scoreOrNull(read.score);
  const band = score === null ? null : scoreBandOf(read.band);
  const labelOf = (key: unknown) =>
    read.sources.find((source) => source.key === key)?.label ?? null;

  return {
    title: "Truck health",
    badge: null,
    score,
    band,
    rating: band ? SCORE_BAND_LABEL[band] : null,
    scoreNote: null,
    scoreNoteDetail: null,
    pendingLabel: "--",
    reason: read.reason ?? null,
    subtitle: "Repairs, maintenance, fault codes, PTIs and fuel economy",
    sources: scoreSources(read.sources),
    pullingDown: (read.pulling_down?.items ?? []).map((item, index) => {
      const link = truckHealthItemLink(item);
      return {
        id: `${String(item.kind)}-${text(item.uuid) ?? text(item.title) ?? ""}-${index}`,
        ...truckHealthItemRow(item, labelOf(item.source)),
        points: null,
        href: link ? hrefOf(link) : null,
      };
    }),
    pullingDownHidden: truckHealthHiddenLines(read.pulling_down?.hidden),
    projection: scoreProjection(read.projection),
    history: scoreHistory(read.history),
    notes: read.notes ?? [],
  };
}
