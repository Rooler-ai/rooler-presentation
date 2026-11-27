"use client";

import { useMemo, useState } from "react";

import type { DisputeDetail, DocumentRead } from "@/shared/api/generated/models";
import { fileManagementGetFileUrl } from "@/shared/api/generated/file-management/file-management";
import { useUploadFiles } from "@/shared/hooks";
import { downloadStoredFile, logger } from "@/shared/lib";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { DocumentSlotModal, DocumentSlotsGridCard } from "@/shared/ui/document-slots";

import {
  useAddDisputeFileMutation,
  useDeleteDisputeFileMutation,
} from "../../../hooks/use-dispute-mutations";
import {
  disputeDocumentFolders,
  type DisputeDocumentFolderKey,
} from "../../../lib/dispute-display";

/**
 * The Documents tab (Q-D4: the claim and crash pages' folder tiles,
 * `DocumentSlotsGridCard`, Figma 5847:90497): DataQs evidence, Court papers
 * and Other (`disputeDocumentFolders`, by each file's `kind`, BAC-507). A
 * tile opens its files — View · Download (`file:read`), Delete
 * (`dataqs:write`, on the Other tile only: a file an evidence slot or the
 * court result uses is held by that use — the backend refuses it with the
 * reason, so the menu doesn't offer it) — and, where a file can go, the
 * upload well (`dataqs:write`): DataQs evidence takes the request's missing
 * files, each filling the next missing slot; Other takes any file; the court
 * papers come with the court result, so that tile has no well.
 */
export function DisputeDocuments({
  dispute,
  canWrite,
}: {
  dispute: DisputeDetail;
  canWrite: boolean;
}) {
  const canRead = useCan(PERMISSIONS.FILE_READ);
  const addFile = useAddDisputeFileMutation(dispute.uuid);
  const remove = useDeleteDisputeFileMutation(dispute.uuid);
  const [toDelete, setToDelete] = useState<DocumentRead | null>(null);
  const folders = useMemo(() => disputeDocumentFolders(dispute), [dispute]);
  // The open folder; kept while the modal fades out so it closes with its content.
  const [openKey, setOpenKey] = useState<DisputeDocumentFolderKey | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const folder = folders.find((f) => f.key === openKey) ?? null;
  const missing = dispute.status === "open" ? (dispute.dataqs?.missing_evidence ?? []) : [];
  const canUploadTo = (key: DisputeDocumentFolderKey | null) =>
    canWrite && (key === "other" || (key === "evidence" && missing.length > 0));

  // One request per file: the endpoint takes one. Evidence fills the missing
  // slots in order; past them a file is added as a plain document.
  const send = async (picked: File[]) => {
    if (!folder || picked.length === 0) return;
    let sent = 0;
    // Each upload toasts its success (the mutation's); a failure stops the
    // rest and is toasted here. The interceptor reports the HTTP error.
    try {
      for (const [i, file] of picked.entries()) {
        const slot = folder.key === "evidence" ? missing[i] : undefined;
        await addFile.mutateAsync({ file, evidenceKey: slot?.key });
        sent += 1;
      }
    } catch (error) {
      showApiErrorToast(
        error,
        sent > 0
          ? `Uploaded ${sent} of ${picked.length} files; the rest didn't go through.`
          : picked.length === 1
            ? `Couldn't upload ${picked[0]!.name}.`
            : "Couldn't upload the files.",
      );
    } finally {
      upload.actions.clearFiles();
    }
  };

  // `useFileUpload` calls the latest `onFilesChange`, so it sees the folder on screen.
  const upload = useUploadFiles({
    multiple: true,
    onFilesChange: (picked) => {
      const files = picked.map((p) => p.file).filter((f) => f instanceof File);
      if (files.length > 0) void send(files);
    },
  });

  // View opens the signed link in a tab opened inside the click, so it isn't blocked.
  const view = (doc: DocumentRead) => {
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    fileManagementGetFileUrl(doc.uuid)
      .then(({ url }) => {
        if (tab) tab.location.href = url;
        else window.open(url, "_blank", "noopener,noreferrer");
      })
      .catch((error: unknown) => {
        tab?.close();
        logger.captureException(error, { source: "safety-disputes/documents/view" });
        showApiErrorToast(error, `Couldn't open ${doc.name}.`);
      });
  };
  const download = (doc: DocumentRead) =>
    void downloadStoredFile(doc.uuid).catch((error: unknown) => {
      logger.captureException(error, { source: "safety-disputes/documents/download" });
      showApiErrorToast(error, `Couldn't download ${doc.name}.`);
    });

  // One row per file: the modal draws the first as `file`, the rest as `moreFiles`.
  const rows = (folder?.files ?? []).map((doc) => ({
    name: doc.name,
    subline: [
      doc.uploaded_by?.full_name ? `Added by ${doc.uploaded_by.full_name}` : "Added by Rooler",
      doc.created_at ? formatDate(doc.created_at) : null,
    ]
      .filter(Boolean)
      .join(" · "),
    onView: canRead ? () => view(doc) : undefined,
    onDownload: canRead ? () => download(doc) : undefined,
    onDelete: canWrite && (doc.kind ?? "other") === "other" ? () => setToDelete(doc) : undefined,
  }));
  const busy = addFile.isPending || remove.isPending;
  const caption =
    folder?.key === "evidence"
      ? missing.length === 1
        ? `The missing file: ${missing[0]?.name}`
        : `The ${missing.length} missing files`
      : "Any file";

  return (
    <div className="flex flex-col bg-surface xl:min-h-full">
      <DocumentSlotsGridCard
        title="Documents"
        isLoading={false}
        slots={folders.map((f) => ({
          key: f.key,
          title: f.title,
          subline: f.subline,
          onFile: f.files.length > 0,
        }))}
        onOpen={(key) => {
          setOpenKey(key);
          setModalOpen(true);
        }}
        className="p-4"
      >
        <DocumentSlotModal
          open={modalOpen && folder !== null}
          onOpenChange={(next) => {
            if (!busy) setModalOpen(next);
          }}
          title={folder?.title ?? ""}
          file={rows[0] ?? null}
          moreFiles={rows.slice(1)}
          upload={
            canUploadTo(folder?.key ?? null)
              ? { files: upload, isPending: addFile.isPending, caption }
              : null
          }
          emptyText={
            folder?.key === "court"
              ? "The court papers come with the court result."
              : "Nothing here yet."
          }
        />
        <ConfirmDialog
          open={toDelete !== null}
          onOpenChange={(next) => {
            if (!next) setToDelete(null);
          }}
          title="Delete this file?"
          description={toDelete?.name}
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          isPending={remove.isPending}
          onConfirm={() => {
            if (!toDelete) return;
            const { name, uuid } = toDelete;
            // A refused delete (the hook toasts the 409's sentence) keeps the dialog.
            remove.mutate(uuid, {
              onSuccess: () => {
                showSuccessToast(`${name} deleted`);
                setToDelete(null);
              },
            });
          }}
        />
      </DocumentSlotsGridCard>
    </div>
  );
}
