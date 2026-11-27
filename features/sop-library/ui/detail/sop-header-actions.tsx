"use client";

import { useState } from "react";

import { sopEditHref, type SopDetail } from "@/entities/sop";
import {
  ConfirmDialog,
  ReportingBoundary,
  ScopedLink,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import {
  IconCheckCircle,
  IconCopy06,
  IconDotsVertical,
  IconEdit02,
  IconSettings01,
  IconSlashCircle01,
} from "@/shared/ui/icons";

import { useReviewSopMutation } from "../../hooks/use-sop-mutations";
import { NewSopDialog } from "../new-sop-dialog";
import { RetireSopDialog } from "./retire-sop-dialog";
import { SopSettingsDialog } from "./sop-settings-dialog";

const outlineButton = "h-9 gap-1.5 rounded-[10px] border-line bg-surface px-3 shadow-none";

type OpenDialog = "review" | "retire" | "settings" | "copy" | null;

/**
 * The SOP page's actions, from the read's `can_edit` / `can_publish`:
 * Edit (the editor's route) and Settings for editors; "No changes needed"
 * (once a version is in effect) and Retire for publishers. A retired SOP is
 * read-only: its one action is "Copy to a new SOP". The dialogs are mounted
 * here, outside the menu, which unmounts its items on close.
 */
export function SopHeaderActions({ sop }: { sop: SopDetail }) {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const review = useReviewSopMutation();
  const close = (open: boolean) => {
    if (!open) setDialog(null);
  };

  if (sop.status === "retired") {
    return (
      <>
        <Button
          type="button"
          variant="outline"
          className={outlineButton}
          onClick={() => setDialog("copy")}
        >
          <IconCopy06 className="size-4" aria-hidden />
          Copy to a new SOP
        </Button>
        {dialog === "copy" ? (
          <ReportingBoundary name="sop-library-copy-sop">
            <NewSopDialog
              open
              onOpenChange={close}
              copyFrom={{
                uuid: sop.uuid,
                title: sop.title,
                category: sop.category,
                departmentUuid: sop.department.uuid,
              }}
            />
          </ReportingBoundary>
        ) : null}
      </>
    );
  }

  const canReview = sop.can_publish && Boolean(sop.current_version);
  const hasMenu = sop.can_edit || sop.can_publish;

  return (
    <>
      {canReview ? (
        <Button
          type="button"
          variant="outline"
          className={outlineButton}
          onClick={() => setDialog("review")}
        >
          <IconCheckCircle className="size-4" aria-hidden />
          No changes needed
        </Button>
      ) : null}
      {hasMenu ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="size-9 rounded-[10px] border-line p-0 shadow-none"
              aria-label="More SOP actions"
            >
              <IconDotsVertical className="size-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {sop.can_edit ? (
              <DropdownMenuItem onSelect={() => setDialog("settings")}>
                <IconSettings01 className="size-4" aria-hidden />
                Settings
              </DropdownMenuItem>
            ) : null}
            {sop.can_publish ? (
              <DropdownMenuItem variant="destructive" onSelect={() => setDialog("retire")}>
                <IconSlashCircle01 className="size-4" aria-hidden />
                Retire
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      {sop.can_edit ? (
        <Button asChild className="h-9 gap-1.5 rounded-xl px-3 shadow-none">
          <ScopedLink href={sopEditHref(sop.uuid)}>
            <IconEdit02 className="size-4" aria-hidden />
            Edit
          </ScopedLink>
        </Button>
      ) : null}

      <ConfirmDialog
        open={dialog === "review"}
        onOpenChange={close}
        variant="default"
        title="No changes needed?"
        description={`This records that “${sop.title}” was reviewed and still holds. The next review moves ${sop.review_every_months} months on; no new version is published.`}
        confirmLabel="Record review"
        pendingLabel="Recording…"
        isPending={review.isPending}
        onConfirm={() =>
          review.mutate(sop.uuid, {
            onSuccess: () => {
              showSuccessToast("Review recorded.");
              setDialog(null);
            },
            onError: (error) => showApiErrorToast(error, "Couldn't record the review."),
          })
        }
      />
      {dialog === "settings" ? (
        <ReportingBoundary name="sop-library-settings">
          <SopSettingsDialog sop={sop} open onOpenChange={close} />
        </ReportingBoundary>
      ) : null}
      {dialog === "retire" ? (
        <ReportingBoundary name="sop-library-retire">
          <RetireSopDialog sop={sop} open onOpenChange={close} />
        </ReportingBoundary>
      ) : null}
    </>
  );
}
