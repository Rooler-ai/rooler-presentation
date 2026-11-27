"use client";

import { useState } from "react";
import { Check, MessageSquareWarning, X } from "lucide-react";

import { IconMessageTextSquare } from "@/shared/ui/icons";

import { EdiTenderStatus } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";

import { OPEN_TENDER_STATUSES } from "../../model/status-labels";
import { TenderAcceptDialog } from "./tender-accept-dialog";
import { TenderCounterDialog } from "./tender-counter-dialog";
import { TenderDeclineDialog } from "./tender-decline-dialog";

export interface TenderActionsProps {
  tenderUuid: string;
  status: EdiTenderStatus;
  /** The partner's offered rate: seeds the Accept dialog, and gives Counter something to negotiate against. */
  offeredRate?: number | null;
  /** Icon-only buttons for a table row; full-label buttons for the detail panel. */
  variant?: "row" | "detail";
}

type OpenDialog = "accept" | "decline" | "counter" | null;

/** Decision controls — only rendered while the tender is still open and the user may respond. */
export function TenderActions({
  tenderUuid,
  status,
  offeredRate,
  variant = "row",
}: TenderActionsProps) {
  const router = useScopedRouter();
  const [open, setOpen] = useState<OpenDialog>(null);
  const close = () => setOpen(null);
  const canRespond = useCan(PERMISSIONS.EDI_TENDER_RESPOND);

  if (!canRespond || !OPEN_TENDER_STATUSES.includes(status)) return null;

  const handleAccepted = (loadUuid: string | null | undefined) => {
    if (loadUuid) router.push(`/edi/loads/${loadUuid}`);
  };

  if (variant === "row") {
    return (
      <div className="flex items-center justify-end gap-1">
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => setOpen("accept")}
          title="Accept tender"
          aria-label="Accept tender"
          className="size-7 rounded-full border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:border-emerald-900/50 dark:text-emerald-300 dark:hover:bg-emerald-900/20"
        >
          <Check className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => setOpen("counter")}
          title="Counter tender"
          aria-label="Counter tender"
          className="size-7 rounded-full border-sky-200 text-sky-700 hover:bg-sky-50 hover:text-sky-800 dark:border-sky-900/50 dark:text-sky-300 dark:hover:bg-sky-900/20"
        >
          <MessageSquareWarning className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => setOpen("decline")}
          title="Decline tender"
          aria-label="Decline tender"
          className="size-7 rounded-full border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <X className="h-3.5 w-3.5" />
        </Button>

        {open === "accept" ? (
          <TenderAcceptDialog
            tenderUuid={tenderUuid}
            offeredRate={offeredRate}
            onClose={close}
            onAccepted={handleAccepted}
          />
        ) : null}
        {open === "counter" ? (
          <TenderCounterDialog tenderUuid={tenderUuid} offeredRate={offeredRate} onClose={close} />
        ) : null}
        {open === "decline" ? (
          <TenderDeclineDialog tenderUuid={tenderUuid} onClose={close} />
        ) : null}
      </div>
    );
  }

  /* Figma 3351:75053 — the decision reads as one primary action with two
     alternatives beside it, so Accept carries the app's primary fill and the
     other two stay outlined; only Counter opens a conversation, so only it
     takes an icon. */
  return (
    <div className="flex items-center gap-2">
      <Button onClick={() => setOpen("accept")} className="h-9 w-[82px] rounded-xl shadow-none">
        Accept
      </Button>
      <Button
        variant="outline"
        onClick={() => setOpen("counter")}
        className="h-9 gap-1.5 rounded-[10px] border-line shadow-none"
      >
        <IconMessageTextSquare className="size-4" aria-hidden />
        Counter
      </Button>
      <Button
        variant="outline"
        onClick={() => setOpen("decline")}
        className="h-9 w-[82px] rounded-[10px] border-line text-destructive shadow-none hover:text-destructive"
      >
        Decline
      </Button>

      {open === "accept" ? (
        <TenderAcceptDialog
          tenderUuid={tenderUuid}
          offeredRate={offeredRate}
          onClose={close}
          onAccepted={handleAccepted}
        />
      ) : null}
      {open === "counter" ? (
        <TenderCounterDialog tenderUuid={tenderUuid} offeredRate={offeredRate} onClose={close} />
      ) : null}
      {open === "decline" ? <TenderDeclineDialog tenderUuid={tenderUuid} onClose={close} /> : null}
    </div>
  );
}
