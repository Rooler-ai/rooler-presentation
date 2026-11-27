"use client";

import { useIsMobile } from "@/shared/hooks/use-mobile";
import { ResponsiveDetailShell, DetailPanelBody } from "@/shared/ui/detail-shell";

import { useCallDetailQuery } from "../../hooks/use-call-detail-query";
import { CallDetailView } from "./call-detail-view";

export interface CallDetailDrawerProps {
  callId: string | null;
  open: boolean;
  onClose: () => void;
}

/**
 * A voice call's detail as a right-hand drawer (Figma 3406:78447): the
 * account-wide Calls board, an assistant's Logs tab and a fleet issue's
 * "Calls made" tab all open the same panel over their table.
 */
export function CallDetailDrawer({ callId, open, onClose }: CallDetailDrawerProps) {
  const isMobile = useIsMobile();
  const query = useCallDetailQuery(open ? callId : null);

  return (
    <ResponsiveDetailShell
      isMobile={isMobile}
      open={open}
      onCloseAction={onClose}
      sheetAriaTitle="Call details"
      sheetClassName="!w-full bg-surface p-0 sm:!max-w-[720px]"
      sheetBodyClassName="flex min-h-full flex-col"
      sheetShowClose={false}
      sheetOverlay
      drawerBodyClassName="px-0"
    >
      <DetailPanelBody
        isLoading={query.isLoading}
        isError={query.isError}
        detail={query.data}
        notFoundMessage="Call not found"
        skeletonRows={4}
        render={(call) => <CallDetailView call={call} onClose={onClose} />}
      />
    </ResponsiveDetailShell>
  );
}
