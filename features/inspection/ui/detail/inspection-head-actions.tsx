"use client";

import { useState } from "react";

import type { CloseOutRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconCheck, IconDotsVertical, IconEdit02, IconTrash01 } from "@/shared/ui/icons";

import { CloseOutCertifyDialog } from "../close-out/close-out-certify-dialog";

/**
 * The header's actions (Figma 5985:72696): Edit, then **Close out** — the
 * §36 signature that the repairs are done (`CloseOutCertifyDialog`). It is
 * there while the repairs aren't signed yet, for those who may sign; until
 * every vehicle defect is repaired it stays disabled and says why. Delete
 * lives in the ⋮ menu between them (the frame has none; plan Q4).
 */
export function InspectionHeadActions({
  inspectionUuid,
  closeOut,
  onEdit,
  onDelete,
}: {
  inspectionUuid: string;
  closeOut: CloseOutRead | undefined;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const canUpdate = useCan(PERMISSIONS.INSPECTION_UPDATE);
  const canDelete = useCan(PERMISSIONS.INSPECTION_DELETE);
  const canCertify = useCan(PERMISSIONS.INSPECTION_CERTIFY_REPAIRS);
  const [certifyOpen, setCertifyOpen] = useState(false);

  const state = closeOut?.state;
  const showCloseOut = canCertify && (state === "needs_repair" || state === "ready_to_sign");
  const readyToSign = state === "ready_to_sign";

  return (
    <>
      {canUpdate ? (
        <Button variant="outline" className="h-9 rounded-[10px] px-3" onClick={onEdit}>
          <IconEdit02 className="size-4" aria-hidden="true" />
          Edit
        </Button>
      ) : null}
      {canDelete ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="size-9 rounded-[10px] p-0 text-label"
              aria-label="More actions"
            >
              <IconDotsVertical className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={onDelete}
            >
              <IconTrash01 className="mr-2 size-4" aria-hidden="true" />
              Delete inspection
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      {showCloseOut ? (
        readyToSign ? (
          closeOutButton(false, () => setCertifyOpen(true))
        ) : (
          // A disabled button takes no pointer, so the reason hangs on its wrapper.
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={0} className="inline-flex rounded-xl">
                {closeOutButton(true)}
              </span>
            </TooltipTrigger>
            <TooltipContent>Record every repair first, then sign them here.</TooltipContent>
          </Tooltip>
        )
      ) : null}
      {showCloseOut && closeOut ? (
        <CloseOutCertifyDialog
          inspectionUuid={inspectionUuid}
          closeOut={closeOut}
          open={certifyOpen}
          onOpenChange={setCertifyOpen}
        />
      ) : null}
    </>
  );
}

function closeOutButton(disabled: boolean, onClick?: () => void) {
  return (
    <Button
      className="h-9 gap-1.5 rounded-xl px-3 shadow-none"
      disabled={disabled}
      onClick={onClick}
    >
      <IconCheck className="size-4" aria-hidden="true" />
      Close out
    </Button>
  );
}
