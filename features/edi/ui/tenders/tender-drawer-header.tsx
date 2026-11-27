"use client";

import type { EdiTenderStatus } from "@/shared/api/generated/models";

import { TenderStatusBadge } from "./tender-status-badge";

export interface TenderDrawerHeaderProps {
  /** The tender's EDI reference, once it has loaded. */
  shipmentId?: string;
  status?: EdiTenderStatus;
  onClose: () => void;
}

/**
 * The drawer's header band (Figma 3351:74762).
 *
 * It belongs to the drawer rather than to the loaded panel, because the Close
 * it carries is the sheet's only visible way out: the tender sheet hides the
 * built-in collapse chevron and renders without a scrim, so a header that
 * appeared only on success would strand anyone whose detail request failed.
 * Title and status simply fill in once the data arrives.
 */
export function TenderDrawerHeader({ shipmentId, status, onClose }: TenderDrawerHeaderProps) {
  return (
    <header className="sticky top-0 z-10 flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4">
      <div className="flex min-w-0 items-center gap-2">
        <h1 className="truncate text-xl leading-8 font-medium text-label">
          {shipmentId ? `EDI Ref # ${shipmentId}` : "Tender"}
        </h1>
        {status ? <TenderStatusBadge status={status} /> : null}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="shrink-0 cursor-pointer text-base font-medium text-destructive hover:underline"
      >
        Close
      </button>
    </header>
  );
}
