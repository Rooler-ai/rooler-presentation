import { OutlineStatusBadge, type OutlineStatusBadgeProps } from "@/shared/ui/outline-status-badge";

export type ApStatusBadgeProps = OutlineStatusBadgeProps;

/**
 * AP's name for the shared outline status pill. The component itself moved to
 * `shared/ui` when the AR loads picker needed the same pill; this alias keeps
 * the AP call sites and their Figma naming unchanged.
 */
export const ApStatusBadge = OutlineStatusBadge;
