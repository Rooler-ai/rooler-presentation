import type { MemberInvitationStatus, MemberStatus } from "../model/types";

/** A read-only status pill: its label and the dot colour (a design token, never a hex). */
export interface StatusPresentation {
  label: string;
  color: string;
}

const NEUTRAL = "var(--label-tertiary)";

/**
 * The three WorkOS-mirrored membership states — the one presentation for a
 * member wherever a membership shows (the members table, the dispatchers
 * list, the dispatcher rail). Display-only: the status changes through the
 * member's organization record, never from a list.
 */
export const MEMBER_STATUS_PRESENTATION: Record<MemberStatus, StatusPresentation> = {
  active: { label: "Active", color: "var(--accent-green)" },
  pending: { label: "Pending", color: "var(--accent-orange)" },
  inactive: { label: "Inactive", color: NEUTRAL },
};

/** Presentation for a row's `status`; an unknown value renders as-is in the neutral colour. */
export const memberStatusPresentation = (status: string): StatusPresentation =>
  (MEMBER_STATUS_PRESENTATION as Record<string, StatusPresentation | undefined>)[
    status.toLowerCase()
  ] ?? { label: status || "—", color: NEUTRAL };

/** Presence next to a status: online = the active green, offline = the neutral gray. */
export const MEMBER_ONLINE_PRESENTATION = {
  online: { label: "Online", color: "var(--accent-green)" },
  offline: { label: "Offline", color: NEUTRAL },
} as const satisfies Record<"online" | "offline", StatusPresentation>;

export const memberOnlinePresentation = (isOnline: boolean): StatusPresentation =>
  isOnline ? MEMBER_ONLINE_PRESENTATION.online : MEMBER_ONLINE_PRESENTATION.offline;

/**
 * An invitation's state (BAC-453): only `pending` can still be accepted,
 * resent or revoked; `expired` is the backend's on-read verdict for a pending
 * invitation past `expires_at`.
 */
export const MEMBER_INVITATION_STATUS_PRESENTATION: Record<
  MemberInvitationStatus,
  StatusPresentation
> = {
  pending: { label: "Pending", color: "var(--accent-orange)" },
  accepted: { label: "Accepted", color: "var(--accent-green)" },
  expired: { label: "Expired", color: NEUTRAL },
  revoked: { label: "Revoked", color: "var(--accent-red)" },
};

/** Presentation for an invitation's `status`; an unknown value renders as-is, neutral. */
export const memberInvitationStatusPresentation = (status: string): StatusPresentation =>
  (MEMBER_INVITATION_STATUS_PRESENTATION as Record<string, StatusPresentation | undefined>)[
    status.toLowerCase()
  ] ?? { label: status || "—", color: NEUTRAL };
