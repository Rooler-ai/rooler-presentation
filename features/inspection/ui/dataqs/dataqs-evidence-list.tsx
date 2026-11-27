"use client";

import { useState } from "react";

import type { DataQsEvidence, DataQsRequestRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { FileUploadDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconAlertTriangle, IconCheckCircle, IconFile06, IconUpload01 } from "@/shared/ui/icons";

import { useUploadDataQsEvidenceMutation } from "../../hooks/use-dataqs";
import { canUploadEvidence, dataqsPackageBlocker, missingEvidence } from "../../lib/dataqs";

/**
 * What goes with the request: the draft's attachment list (what to attach and
 * why), a dispute's evidence slots, and — blocking the package — the
 * required files still missing. A missing file is uploaded from here only on a
 * dispute's request (`dispute_uuid`); otherwise the list says what to get.
 */
export function DataQsEvidenceList({
  request,
  canWrite,
}: {
  request: DataQsRequestRead;
  canWrite: boolean;
}) {
  const upload = useUploadDataQsEvidenceMutation();
  const [target, setTarget] = useState<DataQsEvidence | null>(null);
  const attachments = request.draft?.attachments ?? [];
  const evidence = request.draft?.evidence ?? [];
  const missing = missingEvidence(request);
  const missingKeys = new Set(missing.map((item) => item.key));
  const blocker = dataqsPackageBlocker(request);
  // Evidence slots not in the missing list are shown with their file (or as optional).
  const filled = evidence.filter((item) => !missingKeys.has(item.key));

  if (attachments.length === 0 && evidence.length === 0 && missing.length === 0) return null;

  // FileUploadDialog closes only when this resolves: a failure rethrows so the
  // dialog stays open with the file for another go.
  const handleUpload = async (files: File[]) => {
    const file = files[0];
    if (!target || !file || !request.dispute_uuid) return;
    try {
      await upload.mutateAsync({
        requestUuid: request.uuid,
        disputeUuid: request.dispute_uuid,
        evidenceKey: target.key,
        file,
      });
      showSuccessToast(`${target.name} uploaded.`);
    } catch (error) {
      logger.captureException(error, { source: "inspection/dataqs/evidence" });
      showApiErrorToast(error, `Couldn't upload ${target.name}.`);
      throw error;
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-label">Attachments</h3>

      {blocker ? (
        <p
          role="status"
          className="flex items-start gap-1.5 rounded-xl border border-accent-orange px-3 py-2 text-sm text-accent-orange"
        >
          <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {blocker} The package and filing wait on {missing.length === 1 ? "it" : "them"}.
          </span>
        </p>
      ) : null}

      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {missing.map((item) => (
          <li key={`missing-${item.key}`} className="flex items-start gap-2.5 px-3 py-2.5">
            <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-orange" aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-medium text-label">{item.name}</span>
              <span className="text-xs/5 text-label-tertiary">
                Missing{item.why ? ` · ${item.why}` : ""}
              </span>
            </div>
            {canWrite && canUploadEvidence(request, item) ? (
              <Button
                variant="outline"
                size="sm"
                className="shrink-0 rounded-[10px]"
                disabled={upload.isPending}
                onClick={() => setTarget(item)}
              >
                <IconUpload01 className="size-4" aria-hidden />
                Upload
              </Button>
            ) : null}
          </li>
        ))}
        {filled.map((item) => (
          <li key={`evidence-${item.key}`} className="flex items-start gap-2.5 px-3 py-2.5">
            {item.file_uuid ? (
              <IconCheckCircle className="mt-0.5 size-4 shrink-0 text-accent-green" aria-hidden />
            ) : (
              <IconFile06 className="mt-0.5 size-4 shrink-0 text-label-tertiary" aria-hidden />
            )}
            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-medium text-label">{item.name}</span>
              <span className="truncate text-xs/5 text-label-tertiary">
                {item.file_uuid ? (item.file_name ?? "Uploaded") : "Optional"}
                {item.why ? ` · ${item.why}` : ""}
              </span>
            </div>
          </li>
        ))}
        {attachments.map((item) => (
          <li key={`attachment-${item.name}`} className="flex items-start gap-2.5 px-3 py-2.5">
            <IconFile06 className="mt-0.5 size-4 shrink-0 text-label-tertiary" aria-hidden />
            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-medium text-label">
                {item.name}
                {item.required ? <span className="text-label-tertiary"> · Required</span> : null}
              </span>
              <span className="text-xs/5 text-label-tertiary">{item.why}</span>
            </div>
          </li>
        ))}
      </ul>

      <FileUploadDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        onUpload={handleUpload}
        folderName={target?.name}
        maxFiles={1}
      />
    </div>
  );
}
