"use client";

import { IconAlertTriangle } from "@/shared/ui/icons";
import { TruncatedText } from "@/shared/ui/truncated-text";

import { accountingSyncFailure, type AccountingSyncState } from "../model/accounting-sync";

export interface AccountingSyncFailureNoticeProps {
  /** The document's `accounting_sync` — nothing is drawn unless its last sync failed. */
  sync: AccountingSyncState | null | undefined;
  /** Names the document where the page shows several: "the payment of $500.00 (Nov 3, 2026)". */
  subject?: string;
  /** The band around the notice — its padding, border and background are the page's to give. */
  className?: string;
}

/**
 * Why a document's last sync failed, on the page itself: the provider's own
 * error and when it was last tried. The status pill only says "Failed" until
 * it is hovered, and in automatic mode there was no button press to answer
 * with a toast — so the reason has to stand somewhere it is read without
 * looking for it. Three lines at most; a longer error ends in "…" and opens
 * whole on hover.
 */
export function AccountingSyncFailureNotice({
  sync,
  subject,
  className,
}: AccountingSyncFailureNoticeProps) {
  const failure = accountingSyncFailure(sync, subject);
  if (!failure) return null;

  return (
    <div className={className}>
      <p
        role="status"
        className="flex items-start gap-2 rounded-xl bg-accent-red/10 px-3 py-2 text-sm/5 text-label"
      >
        <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-red" aria-hidden />
        <TruncatedText lines={3} className="break-words">
          <span className="font-medium">{failure.title}</span>
          {failure.detail ? ` ${failure.detail}` : null}
        </TruncatedText>
      </p>
    </div>
  );
}
