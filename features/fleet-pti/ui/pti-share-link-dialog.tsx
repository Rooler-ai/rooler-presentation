"use client";

import { useState } from "react";

import { formatDateTime } from "@/shared/lib/format";
import {
  copyToClipboardWithToast,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconCopy06, IconLink03, IconXCircle } from "@/shared/ui/icons";

import {
  useCreatePtiPublicLinkMutation,
  useDeletePtiPublicLinkMutation,
} from "../hooks/use-pti-occurrences";
import type { PTIPublicLinkRead } from "../model/types";

export interface PtiShareLinkDialogProps {
  occurrenceUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * "Share link" on the PTI review screen: mints a no-login link a dispatcher
 * can text or hand to a driver without the app. Minting again replaces the
 * previous link immediately — at most one live link per occurrence — so the
 * raw URL is shown right here (it can't be fetched again) with a copy button
 * and the revoke action.
 */
export function PtiShareLinkDialog({
  occurrenceUuid,
  open,
  onOpenChange,
}: PtiShareLinkDialogProps) {
  const [link, setLink] = useState<PTIPublicLinkRead | null>(null);
  const create = useCreatePtiPublicLinkMutation();
  const revoke = useDeletePtiPublicLinkMutation();
  const isBusy = create.isPending || revoke.isPending;

  const handleGenerate = () => {
    create.mutate(occurrenceUuid, {
      onSuccess: (result) => {
        setLink(result);
        showSuccessToast(link ? "New link created" : "Link created");
      },
      onError: (error) => showApiErrorToast(error, "Could not create the link."),
    });
  };

  const handleRevoke = () => {
    revoke.mutate(occurrenceUuid, {
      onSuccess: () => {
        setLink(null);
        showSuccessToast("Link revoked");
      },
      onError: (error) => showApiErrorToast(error, "Could not revoke the link."),
    });
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (isBusy) return;
        onOpenChange(next);
        // The next open starts clean — a stale URL shown here would look live.
        if (!next) setLink(null);
      }}
      title="Share link"
      footer={
        <>
          {link ? (
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={handleRevoke}
              className="h-9 cursor-pointer gap-1.5 rounded-xl text-accent-red shadow-none hover:text-accent-red"
            >
              {revoke.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <IconXCircle className="size-4" aria-hidden="true" />
              )}
              Revoke
            </Button>
          ) : null}
          <Button
            type="button"
            disabled={isBusy}
            onClick={handleGenerate}
            className="h-9 cursor-pointer gap-1.5 rounded-xl shadow-none"
          >
            {create.isPending ? (
              <Spinner className="size-4" />
            ) : (
              <IconLink03 className="size-4" aria-hidden="true" />
            )}
            {link ? "Generate new link" : "Generate link"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium text-label-secondary">
          Anyone with this link can fill in this inspection without signing in — no app needed. It
          expires on its own, and creating a new link stops the old one working right away.
        </p>

        {link ? (
          <>
            <div className="flex items-center gap-2">
              <Input readOnly value={link.url} className="h-9 text-sm" />
              <Button
                type="button"
                variant="outline"
                className="h-9 w-9 shrink-0 cursor-pointer rounded-[10px] p-0 shadow-none"
                onClick={() => void copyToClipboardWithToast(link.url, "Link")}
                aria-label="Copy link"
              >
                <IconCopy06 className="size-4" aria-hidden="true" />
              </Button>
            </div>
            <p className="text-xs font-medium text-label-tertiary">
              Expires {formatDateTime(link.expires_at)}
            </p>
          </>
        ) : null}
      </div>
    </FormModal>
  );
}
