import { OutlineStatusBadge, StatusBadge } from "@/shared/ui";

import { SOP_STATUS_DOT_COLOR, SOP_STATUS_TEXT_CLASS, sopStatusLabel } from "../model/labels";
import type { SopStatus } from "../model/types";

const toneOf = (status: string): SopStatus =>
  status === "published" || status === "retired" ? status : "draft";

/** An SOP's status as the grid's dot + label (`StatusBadge`). */
export function SopStatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <StatusBadge
      label={sopStatusLabel(status)}
      color={SOP_STATUS_DOT_COLOR[toneOf(status)]}
      className={className}
    />
  );
}

/** The same status as the page header's outline pill. */
export function SopStatusPill({ status }: { status: string }) {
  return (
    <OutlineStatusBadge
      wide
      label={sopStatusLabel(status)}
      className={SOP_STATUS_TEXT_CLASS[toneOf(status)]}
    />
  );
}
