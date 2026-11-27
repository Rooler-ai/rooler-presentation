/**
 * Syncing documents through the dialog — the one document of a page, or the
 * checked rows of a list: the platforms they can go to, which of them a
 * platform takes, and what a finished sync says. Words and rules only; the
 * requests live in the hooks.
 *
 * Every sync — one document or five thousand — goes to the backend as one job
 * that a worker runs: it survives a closed tab, shows as a background task
 * (`sync-task.ts`), and every document of it ends with the answer its own
 * Sync endpoint would give.
 */
import type {
  CompanySyncTargetsRead,
  SyncJobRead,
  SyncTargetRead,
} from "@/shared/api/generated/models";

import {
  ACCOUNTING_SYNC_KIND,
  BOOKED_WHEN,
  accountingSyncDocumentName,
  accountingSyncOutcome,
  accountingSystemName,
  type AccountingSyncDocument,
  type AccountingSyncOutcome,
  type AccountingSyncResult,
} from "./accounting-sync";

/** The most documents the backend takes in one sync. */
export const MAX_SYNC_DOCUMENTS = 5000;

/** "1 bill", "3 bills", "2 batches" — the subject of a sync, as the dialog's title says it. */
export const countOf = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`;

/** One document of a sync. */
export interface AccountingSyncItem {
  /** The document's uuid — what its sync endpoint takes. */
  uuid: string;
  /** What the result list calls it: "BL-000013". */
  label: string;
  /** The company the document belongs to; left out when the row does not say. */
  companyUuid?: string | null;
}

/** What a page or a list asks `AccountingSyncDialog` to sync. */
export interface AccountingSyncDialogRequest {
  /** What every document of the request is — it decides the wording and the backend's `kind`. */
  document: AccountingSyncDocument;
  /** What is being sent, in the title's own words: "BL-000013", "3 invoices", "2 batches". */
  subject: string;
  /**
   * The documents — or how to gather them first, for rows that stand for
   * several (the bills of the checked batches, a payroll run's settlements:
   * batches are never synced themselves).
   */
  items: AccountingSyncItem[] | (() => Promise<AccountingSyncItem[]>);
  /**
   * The caches that show the documents — invalidated when the sync ends,
   * wherever the user is by then. Plain query keys (`billsKeys.all(scopeKey)`):
   * they are kept with the background task, so no functions.
   */
  invalidateKeys: readonly (readonly unknown[])[];
  /**
   * Once the sync has started and the dialog has closed — the usual thing is
   * to clear the table's selection.
   */
  onStarted?: () => void;
}

export type AccountingSyncMode = "manual" | "automatic";

/** A place documents can be synced to: one accounting connection. */
export interface AccountingSyncPlatform {
  /** The connection's uuid — sent with the sync as `connection_uuid`. */
  key: string;
  /** The provider as the catalog calls it: "QuickBooks Online". */
  name: string;
  /** What sentences call it: "QuickBooks". */
  systemName: string;
  /** The selected companies whose documents it takes. */
  companies: { uuid: string; name: string }[];
  /** The connection belongs to the whole organization, not to one company. */
  shared: boolean;
  /** Whether it also books documents by itself; `null` when the backend names another mode. */
  mode: AccountingSyncMode | null;
}

const modeOf = (target: SyncTargetRead): AccountingSyncMode | null =>
  target.push_mode === "manual" || target.push_mode === "automatic" ? target.push_mode : null;

/**
 * The sync targets (`GET /accounting/accounting-sync/targets` — per selected
 * company, the connections its documents can sync with) as platforms: one per
 * connection, with the companies it serves, in the order the backend lists them.
 */
export const accountingSyncPlatforms = (
  targets: readonly CompanySyncTargetsRead[],
): AccountingSyncPlatform[] => {
  const platforms = new Map<string, AccountingSyncPlatform>();
  for (const { company, targets: companyTargets } of targets) {
    for (const target of companyTargets ?? []) {
      const platform = platforms.get(target.connection_uuid) ?? {
        key: target.connection_uuid,
        name: target.provider_name,
        systemName: accountingSystemName(target.provider_key),
        companies: [],
        shared: target.owner_scope === "organization",
        mode: modeOf(target),
      };
      platform.companies.push({ uuid: company.uuid, name: company.name });
      platforms.set(platform.key, platform);
    }
  }
  return [...platforms.values()];
};

/**
 * The documents a picked platform takes: the ones of the companies it serves.
 * A document whose company is not known goes with any pick — the backend is
 * the one that knows.
 */
export const itemsServedBy = <TItem extends AccountingSyncItem>(
  platform: AccountingSyncPlatform,
  items: readonly TItem[],
): TItem[] => {
  const served = new Set(platform.companies.map((company) => company.uuid));
  return items.filter((item) => !item.companyUuid || served.has(item.companyUuid));
};

/** What became of one document of a sync. */
export interface AccountingSyncRunEntry {
  item: AccountingSyncItem;
  /** The backend's answer for it. */
  answer: AccountingSyncResult;
}

export interface AccountingSyncRun {
  /** The documents that were tried, in the order they were sent. */
  entries: AccountingSyncRunEntry[];
  /** How many documents the sync was asked to send. */
  total: number;
  /**
   * `complete` — every document was tried; `stopped` — the user ended it;
   * `broken` — the job itself failed part-way (`error` says why).
   */
  ended: "complete" | "stopped" | "broken";
  /** The job's own error, when it broke. */
  error?: string | null;
}

/** The job is over — nothing more will be tried. */
export const isSyncJobFinished = (job: Pick<SyncJobRead, "status"> | null | undefined): boolean =>
  job?.status === "completed" || job?.status === "cancelled" || job?.status === "failed";

/** The body of a multi-document sync: the documents in the order sent, and the picked platform. */
export const syncJobBody = (
  document: AccountingSyncDocument,
  items: readonly AccountingSyncItem[],
  connectionUuid: string,
) => ({
  documents: items.map((item) => ({ kind: ACCOUNTING_SYNC_KIND[document], uuid: item.uuid })),
  connection_uuid: connectionUuid,
});

/** What each document of a sync is called — "BL-000013" — by its uuid. */
export type AccountingSyncLabels = ReadonlyMap<string, string>;

/**
 * What a document is called when its label is not known — the labels live in
 * this tab's memory only, so a reload in the middle of a sync loses them.
 */
const unnamed = (document: AccountingSyncDocument, uuid: string): string =>
  `${accountingSyncDocumentName(document)} ${uuid.slice(0, 8)}`;

/**
 * A job as a run: one entry per document the worker has tried (`result` is
 * `null` until then), under the label the list gave it.
 */
export const runOfSyncJob = (
  job: SyncJobRead,
  document: AccountingSyncDocument,
  labels?: AccountingSyncLabels,
): AccountingSyncRun => {
  const entries = (job.items ?? []).flatMap((row): AccountingSyncRunEntry[] => {
    if (row.result == null) return [];
    return [
      {
        item: { uuid: row.uuid, label: labels?.get(row.uuid) ?? unnamed(document, row.uuid) },
        answer: { result: row.result, detail: row.detail ?? null, sync: row.sync ?? null },
      },
    ];
  });
  return {
    entries,
    total: job.total,
    ended: job.status === "cancelled" ? "stopped" : job.status === "failed" ? "broken" : "complete",
    error: job.error ?? null,
  };
};

export interface AccountingSyncRunLine {
  tone: AccountingSyncOutcome["tone"];
  text: string;
}

export interface AccountingSyncRunProblem {
  uuid: string;
  label: string;
  /** The backend's own explanation where it gave one. */
  message: string;
  tone: "warning" | "error";
}

export interface AccountingSyncRunSummary {
  /** One line per outcome that happened, the good news first. */
  lines: AccountingSyncRunLine[];
  /** The documents that need a look, in the order they were sent. */
  problems: AccountingSyncRunProblem[];
  /**
   * The same in a few words — the one line of the background task's card:
   * "4 synced · 2 not synced". As bad as its worst part.
   */
  digest: AccountingSyncRunLine;
  /** At least one document ended where it belongs (booked, already there, taken out, not due). */
  anySettled: boolean;
}

const SETTLED_RESULTS = ["synced", "already_synced", "removed", "not_in_books"] as const;

const worstTone = (
  tones: readonly AccountingSyncRunLine["tone"][],
): AccountingSyncRunLine["tone"] =>
  tones.includes("error")
    ? "error"
    : tones.includes("warning")
      ? "warning"
      : tones.includes("success")
        ? "success"
        : "info";

/**
 * A finished sync in sentences: how many documents were booked, were already
 * there, were taken out or are not due yet — and, one by one, the documents
 * that were not synced, each with the reason the backend gave.
 */
export const summarizeAccountingSyncRun = (
  run: AccountingSyncRun,
  document: AccountingSyncDocument,
  systemName: string,
): AccountingSyncRunSummary => {
  const isSettled = (entry: AccountingSyncRunEntry) =>
    (SETTLED_RESULTS as readonly string[]).includes(entry.answer.result);
  const anySettled = run.entries.some(isSettled);

  // One document: its own sentence — "Bill synced to QuickBooks." — not a count of one.
  const [only] = run.entries;
  if (run.total === 1 && only) {
    const outcome = accountingSyncOutcome(only.answer, document);
    const line = { tone: outcome.tone, text: outcome.message };
    return { lines: [line], problems: [], digest: line, anySettled };
  }

  const count = (result: string) =>
    run.entries.filter((entry) => entry.answer.result === result).length;
  const lines: AccountingSyncRunLine[] = [];
  const short: string[] = [];
  const add = (
    amount: number,
    tone: AccountingSyncRunLine["tone"],
    text: string,
    inShort: string,
  ) => {
    if (amount <= 0) return;
    lines.push({ tone, text: `${amount} ${text}` });
    short.push(`${amount} ${inShort}`);
  };

  add(count("synced"), "success", `synced to ${systemName}`, "synced");
  add(count("already_synced"), "info", `already in ${systemName} — nothing changed`, "unchanged");
  add(count("removed"), "success", `removed from ${systemName}`, "removed");
  add(count("not_in_books"), "info", `not due yet — ${BOOKED_WHEN[document]}`, "not due yet");

  const problems = run.entries.flatMap((entry): AccountingSyncRunProblem[] => {
    if (isSettled(entry)) return [];
    const outcome = accountingSyncOutcome(entry.answer, document);
    return [
      {
        uuid: entry.item.uuid,
        label: entry.item.label,
        message: outcome.message,
        tone: outcome.tone === "warning" || outcome.tone === "info" ? "warning" : "error",
      },
    ];
  });
  add(
    problems.length,
    problems.some((problem) => problem.tone === "error") ? "error" : "warning",
    "not synced — listed below",
    "not synced",
  );

  const notSent = run.total - run.entries.length;
  if (run.ended === "broken") {
    const why = run.error?.trim();
    lines.push({
      tone: "error",
      text: `${notSent > 0 ? `${notSent} not sent — the` : "The"} sync broke off${why ? `: ${why}` : ""}`,
    });
    short.push(notSent > 0 ? `${notSent} not sent — the sync broke off` : "the sync broke off");
  } else {
    add(notSent, "warning", "not sent — the sync was stopped", "not sent");
  }

  return {
    lines,
    problems,
    digest: {
      tone: worstTone(lines.map((line) => line.tone)),
      text: short.join(" · ") || "Sync finished.",
    },
    anySettled,
  };
};
