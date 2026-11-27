import type { SopDetail } from "@/entities/sop";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";

/** What the Read tab says about the reader's own acknowledgment (`my_acknowledgment`). */
export type SopAckDisplay =
  | { kind: "none" }
  | { kind: "owed"; version: number | null; dueOn: string | null; changed: string | null }
  | { kind: "overdue"; version: number | null; dueOn: string | null; changed: string | null }
  | { kind: "acknowledged"; version: number | null; acknowledgedAt: string | null };

/**
 * `my_acknowledgment` → what to show: `not_asked` (or none sent) → nothing;
 * `owed` / `overdue` → the form, with the due date and, when a live value
 * changed since they acknowledged it, what changed (`changed`, handoff 25);
 * `acknowledged` → the
 * date and the version.
 */
export function sopAckDisplay(mine: SopDetail["my_acknowledgment"]): SopAckDisplay {
  if (!mine) return { kind: "none" };
  const version = mine.version ?? null;
  switch (mine.state) {
    case "owed":
    case "overdue":
      return {
        kind: mine.state,
        version,
        dueOn: mine.due_on ?? null,
        changed: mine.changed?.trim() || null,
      };
    case "acknowledged":
      return { kind: "acknowledged", version, acknowledgedAt: mine.acknowledged_at ?? null };
    default:
      return { kind: "none" };
  }
}

/**
 * The version an acknowledgment is for: the read's `acknowledge_version_uuid`
 * (a translation that is behind counts for the version it was made from),
 * else the version in effect; `null` = nothing to acknowledge.
 */
export const sopAckVersionUuid = (
  sop: Pick<SopDetail, "acknowledge_version_uuid" | "current_version">,
): string | null => sop.acknowledge_version_uuid ?? sop.current_version?.uuid ?? null;

/** "I have read and understood {SOP}, version {n}". */
export const sopAckStatement = (title: string, version: number | null | undefined): string =>
  version != null
    ? `I have read and understood ${title}, version ${version}`
    : `I have read and understood ${title}`;

/** "Changed: {changed}. Please read and acknowledge it again." — owed again after an amount changed. */
export const sopAckChangedNote = (changed: string): string =>
  `Changed: ${changed.replace(/\.$/, "")}. Please read and acknowledge it again.`;

/** Where a refused acknowledgment is said. */
export type SopAckErrorTarget =
  { kind: "stale"; message: string } | { kind: "name"; message: string } | { kind: "toast" };

/**
 * 409 "Version {n} is the one in effect now. Reload and read it first." →
 * said above the button, and the SOP is read again; 422 "Type your full
 * name to acknowledge." → under the name field; anything else → a toast.
 */
export function sopAckErrorTarget(error: unknown): SopAckErrorTarget {
  const status = httpStatusOf(error);
  if (status === 409) {
    return {
      kind: "stale",
      message: getApiErrorMessage(error, "A newer version is in effect now."),
    };
  }
  if (status === 422) {
    return {
      kind: "name",
      message: getApiErrorMessage(error, "Type your full name to acknowledge."),
    };
  }
  return { kind: "toast" };
}

/** How an acknowledgment was given (`method` on the roster). */
export const SOP_ACK_METHOD_LABELS: Record<string, string> = {
  web: "On the web",
  driver_app: "Driver app",
  in_person: "Signed paper copy",
};

export const sopAckMethodLabel = (method: string | null | undefined): string =>
  method ? (SOP_ACK_METHOD_LABELS[method] ?? method) : "—";

/** "{reminded} of {owed} reminded (only people with the Telegram bot connected get it)". */
export const sopRemindMessage = ({ owed, reminded }: { owed: number; reminded: number }): string =>
  `${reminded} of ${owed} reminded (only people with the Telegram bot connected get it)`;
