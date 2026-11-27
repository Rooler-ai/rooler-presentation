"use client";

import { useState, type MouseEvent } from "react";

import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconEdit02 } from "@/shared/ui/icons";

import { useCandidateApplicationQuery } from "../../../../hooks/use-candidate-application-query";
import type { ApplicationEditSection } from "../../../../lib/application-edit";
import { ApplicationEditDialog } from "./application-edit-dialog";

/** Only a signed application can be edited (the PATCH's 409 otherwise). */
export const EDIT_NEEDS_SIGNED_HINT = "Editable once the driver has signed the application";

/** The card-header pencil — also the Main info card's. */
export const PENCIL_CLASS =
  "flex rounded-sm text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary [&_svg]:size-5";

const swallow = (event: MouseEvent) => event.preventDefault();

export interface ApplicationEditButtonProps {
  /** The candidate's hiring case; without it there is nothing to edit (no pencil). */
  caseUuid?: string;
  section: ApplicationEditSection;
  /** Accessible name and dialog title — "Edit address". */
  label: string;
}

/**
 * An application card's edit pencil. Hidden without `hiring_application:update`;
 * inert with a hint until the driver has signed (`source !== "signed"` — a draft
 * or nothing on file); otherwise it opens the section's edit dialog. Reads the
 * tab from the application query's cache (same key as the tab, no extra fetch).
 */
export function ApplicationEditButton({ caseUuid, section, label }: ApplicationEditButtonProps) {
  const canEdit = useCan(PERMISSIONS.HIRING_APPLICATION_UPDATE);
  const { data: application = null } = useCandidateApplicationQuery(canEdit ? caseUuid : undefined);
  const [open, setOpen] = useState(false);

  if (!canEdit || !caseUuid) return null;

  if (application?.source !== "signed") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          {/* `aria-disabled`, not `disabled`, so hover and focus still show the hint. */}
          <button
            type="button"
            aria-disabled
            aria-label={label}
            onClick={swallow}
            className={cn(PENCIL_CLASS, "cursor-default opacity-50")}
          >
            <IconEdit02 aria-hidden="true" />
          </button>
        </TooltipTrigger>
        <TooltipContent>{EDIT_NEEDS_SIGNED_HINT}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={label}
        onClick={() => setOpen(true)}
        className={PENCIL_CLASS}
      >
        <IconEdit02 aria-hidden="true" />
      </button>
      {open ? (
        <ApplicationEditDialog
          open={open}
          onOpenChange={setOpen}
          caseUuid={caseUuid}
          section={section}
          title={label}
          application={application}
        />
      ) : null}
    </>
  );
}
