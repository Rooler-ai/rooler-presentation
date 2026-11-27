import type { CustomBotRead, GroupRead } from "@/shared/api/generated/models";

import type { GroupNotifyKey, WatchedGroup } from "../model/group";

/**
 * A switch's effective value. `GroupRead.settings` is an untyped record the
 * backend fills with every `notify_*`; a missing key falls back to the
 * backend's `CATEGORY_DEFAULTS` — off for safety events, on for the rest.
 */
export const groupNotifies = (
  settings: Record<string, unknown> | null | undefined,
  key: GroupNotifyKey,
): boolean => {
  const value = settings?.[key];
  if (typeof value === "boolean") return value;
  return key !== "notify_safety_events";
};

/** `settings` with one switch changed — the optimistic cache write after a toggle. */
export const withGroupNotify = (group: GroupRead, key: GroupNotifyKey, on: boolean): GroupRead => ({
  ...group,
  settings: { ...group.settings, [key]: on },
});

/** `status: "left"` — the bot was removed from the chat; `/connect` there revives it. */
export const isGroupActive = (group: Pick<GroupRead, "status">) => group.status === "active";

export const groupTitle = (group: { title?: string | null }) =>
  group.title?.trim() || "Untitled group";

/** `@bot` from a `bot_username` / `username` with or without the `@`. */
export const botHandle = (username: string) => `@${username.replace(/^@/, "")}`;

/** What the connect dialog compares against: each group's `connected_at` when the code was made. */
export type GroupSnapshot = Record<string, string | null>;

export const snapshotGroups = (groups: readonly WatchedGroup[] | undefined): GroupSnapshot =>
  Object.fromEntries((groups ?? []).map((g) => [g.uuid, g.connected_at ?? null]));

/**
 * The group a `/connect` connected since the code was shown: a uuid that
 * wasn't in the snapshot, or one whose `connected_at` moved (the backend
 * stamps it on every `/connect`, a reconnect of a group already listed
 * included — on the company's group list and on `safety_groups` alike).
 * `since` (epoch ms, when the code was shown) also catches a group stamped at
 * or after it when the snapshot was taken late (the list loaded after the
 * code). `undefined` while none.
 */
export const findConnectedGroup = <T extends WatchedGroup>(
  snapshot: GroupSnapshot,
  groups: readonly T[] | undefined,
  since?: number,
): T | undefined =>
  (groups ?? []).find((group) => {
    if (!(group.uuid in snapshot)) return true;
    const now = group.connected_at ?? null;
    if (now === null) return false;
    if (now !== snapshot[group.uuid]) return true;
    return since !== undefined && connectedSince(now, since);
  });

/** `connected_at` (ISO) is at or after `since` (epoch ms); an unparsable stamp is not. */
export const connectedSince = (connectedAt: string, since: number): boolean => {
  const at = Date.parse(connectedAt);
  return Number.isFinite(at) && at >= since;
};

/** Whole minutes left (at least 1 while any time is left, 0 once it's over). */
export const minutesLeft = (expiresAt: number, now: number): number => {
  const ms = expiresAt - now;
  return ms <= 0 ? 0 : Math.max(1, Math.round(ms / 60_000));
};

/** The company's own bot (`kind: "company"`) — at most one per company. */
export const findCompanyBot = (bots: readonly CustomBotRead[] | undefined) =>
  bots?.find((bot) => bot.kind === "company");
