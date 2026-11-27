import { cn } from "@/shared/lib/cn";

import { OutlineStatusBadge } from "../outline-status-badge";
import { DOCUMENT_SLOT_TONE_CLASS, type DocumentSlotPill } from "./document-slot-status";

export interface DocumentSlotStatusPillProps {
  pill: DocumentSlotPill;
  className?: string;
}

/** A slot's outline pill — Uploaded / Pending / Expiring / Expired, in its tone's colour. */
export function DocumentSlotStatusPill({ pill, className }: DocumentSlotStatusPillProps) {
  return (
    <OutlineStatusBadge
      label={pill.label}
      className={cn(DOCUMENT_SLOT_TONE_CLASS[pill.tone], className)}
    />
  );
}
