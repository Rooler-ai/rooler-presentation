"use client";

import { useState } from "react";

import type { BinderDocumentRead } from "@/shared/api/generated/models";
import { fileManagementGetFileUrl } from "@/shared/api/generated/file-management/file-management";
import { logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { OutlineStatusBadge, showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { Switch } from "@/shared/ui/components/switch";
import { IconAlertTriangle, IconEye, IconRefreshCw, IconUpload01 } from "@/shared/ui/icons";

import { canUploadBinderDocument, isBinderDocumentOnFile } from "../../../lib/binder-documents";
import {
  BINDER_MEDIUM_LABEL,
  BINDER_TONE_PILL_CLASS,
  BINDER_TONE_TEXT_CLASS,
  binderDocumentStatusLabel,
  binderStatusTone,
  type BinderMedium,
} from "../../../model/binder";

/** The width of the "Shown when scanned" column — its header in the group sits over the switches. */
export const BINDER_SWITCH_COLUMN_CLASS = "w-24 shrink-0";

/** A small grey tag beside the name: the medium, "Shared by every truck". */
function NeutralChip({ children }: { children: string }) {
  return (
    <span className="inline-flex h-5 items-center rounded-md bg-surface-tertiary px-1.5 text-xs/4 font-medium whitespace-nowrap text-label-secondary">
      {children}
    </span>
  );
}

/**
 * One binder document: its name with a status pill (the word, in the tone's
 * colour), the medium and "Shared by every truck" tags; under it the server's
 * status line (plus "awaiting review" while compliance hasn't approved the
 * file) and its warning in amber. Actions say what they do: View (the file
 * on record, in a new tab; `file:read`), Upload / Replace (truck:update; never for state
 * permits). The switch on the right is the "Shown when scanned" column.
 */
export function BinderDocumentRow({
  document,
  canUpdate,
  isSwitching,
  onShownChange,
  onUpload,
}: {
  document: BinderDocumentRead;
  canUpdate: boolean;
  /** The visibility call for this row is in flight. */
  isSwitching: boolean;
  onShownChange: (shown: boolean) => void;
  onUpload: () => void;
}) {
  const canReadFiles = useCan(PERMISSIONS.FILE_READ);
  const [isOpening, setIsOpening] = useState(false);
  const tone = binderStatusTone(document.status);
  const onFile = isBinderDocumentOnFile(document);
  const fileUuid = document.file_uuid;
  const medium = BINDER_MEDIUM_LABEL[document.medium as BinderMedium] ?? null;

  const openFile = async () => {
    if (!fileUuid || isOpening) return;
    setIsOpening(true);
    // Browsers block a tab opened after an await: open it now, inside the
    // click, and point it at the signed link once it arrives.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const { url } = await fileManagementGetFileUrl(fileUuid);
      if (tab) tab.location.href = url;
      else window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      tab?.close();
      logger.captureException(error, { source: "trucks/binder/open-document" });
      showApiErrorToast(error, `Couldn't open ${document.name}.`);
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <li className="flex items-start gap-3 p-3 md:items-center">
      <div className="flex min-w-0 flex-1 flex-col gap-3 md:flex-row md:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-sm/5 font-semibold text-label">{document.name}</p>
            <OutlineStatusBadge
              label={binderDocumentStatusLabel(document.status)}
              className={cn("leading-4.5", BINDER_TONE_PILL_CLASS[tone])}
            />
            {medium ? <NeutralChip>{medium}</NeutralChip> : null}
            {document.shared ? <NeutralChip>Shared by every truck</NeutralChip> : null}
          </div>
          <p className={cn("text-sm/5 font-medium", BINDER_TONE_TEXT_CLASS[tone])}>
            {document.status_line}
            {onFile && document.review_status === "pending" ? (
              <span className="text-label-tertiary"> · Awaiting compliance review</span>
            ) : null}
          </p>
          {document.warning ? (
            <p className="flex items-start gap-1.5 text-sm/5 font-medium text-accent-orange">
              <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {document.warning}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {fileUuid && canReadFiles ? (
            <Button
              variant="outline"
              className="h-8 px-3"
              aria-label={`View ${document.name}`}
              disabled={isOpening}
              onClick={() => void openFile()}
            >
              {isOpening ? (
                <Spinner className="size-4" />
              ) : (
                <IconEye className="size-4" aria-hidden="true" />
              )}
              View
            </Button>
          ) : null}
          {canUpdate && canUploadBinderDocument(document) ? (
            <Button
              variant="outline"
              className="h-8 px-3"
              aria-label={`${onFile ? "Replace" : "Upload"} ${document.name}`}
              onClick={onUpload}
            >
              {onFile ? (
                <IconRefreshCw className="size-4" aria-hidden="true" />
              ) : (
                <IconUpload01 className="size-4" aria-hidden="true" />
              )}
              {onFile ? "Replace" : "Upload"}
            </Button>
          ) : null}
        </div>
      </div>

      <div className={cn("flex h-8 items-center justify-center", BINDER_SWITCH_COLUMN_CLASS)}>
        <Switch
          checked={document.shown}
          disabled={!canUpdate || isSwitching}
          onCheckedChange={onShownChange}
          aria-label={`Show ${document.name} when the code is scanned`}
        />
      </div>
    </li>
  );
}
