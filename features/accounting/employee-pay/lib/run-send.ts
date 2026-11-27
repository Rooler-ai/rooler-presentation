import type { EmployeePayRunSendItem, EmployeePayRunSendRead } from "@/shared/api/generated/models";
import { titleCase } from "@/shared/lib/format";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** The backend's reason for a statement it refused, in words. */
const REASONS: Record<string, string> = {
  no_address: "no email on file",
  no_telegram: "Telegram not linked",
};

const failure = (item: EmployeePayRunSendItem): string => {
  const who = item.statement_number || item.employee.full_name || "A statement";
  const why = item.reason ? (REASONS[item.reason] ?? titleCase(item.reason)) : null;
  return why ? `${who} (${why})` : who;
};

/**
 * What "Send statements" on a payroll run did, in one line for the toast:
 * how many went out and what was skipped — already sent, the sender's own,
 * not numbered yet — and, apart, the ones refused with their reasons.
 */
export const summarizeRunSend = (
  read: Pick<EmployeePayRunSendRead, "items">,
): { sent: string; failed: string | null } => {
  const items = read.items ?? [];
  const count = (result: EmployeePayRunSendItem["result"]) =>
    items.filter((item) => item.result === result).length;

  const queued = count("queued");
  const parts: string[] = [];
  if (queued > 0) parts.push(`${plural(queued, "statement", "statements")} sent`);
  const already = count("already_sent");
  if (already > 0) parts.push(`${already} already sent`);
  if (count("own") > 0) parts.push("your own is not sent by you");
  const unnumbered = count("no_number");
  if (unnumbered > 0) parts.push(`${unnumbered} not numbered yet`);

  const failed = items.filter((item) => item.result === "failed");
  return {
    sent: parts.length > 0 ? parts.join(" · ") : "Nothing was sent.",
    failed:
      failed.length > 0
        ? `${plural(failed.length, "statement", "statements")} could not be sent: ${failed.map(failure).join(", ")}.`
        : null,
  };
};
