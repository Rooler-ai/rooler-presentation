// The pure module, not the barrel: the barrel carries the member pickers (React),
// which the node tests of this model must not load.
import {
  memberOnlinePresentation,
  memberStatusPresentation,
} from "@/entities/member/lib/member-status";

/**
 * A dispatcher IS a member (the list is a projection of the organization's
 * members), so its status and presence pills are the member presentation —
 * one place for the three WorkOS-mirrored states and their design tokens.
 * Kept under the badge names the dispatcher columns and rail already read.
 */
export function dispatcherStatusBadge(status: string): { label: string; dotColor: string } {
  const { label, color } = memberStatusPresentation(status);
  return { label, dotColor: color };
}

export function dispatcherOnlineBadge(isOnline: boolean): { label: string; dotColor: string } {
  const { label, color } = memberOnlinePresentation(isOnline);
  return { label, dotColor: color };
}
