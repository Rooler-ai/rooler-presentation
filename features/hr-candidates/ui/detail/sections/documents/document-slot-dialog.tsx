"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";

import type { SlotTileRead } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { EditDateField, showApiErrorToast } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { DocumentSlotModal } from "@/shared/ui/document-slots";

import {
  openSlotDocument,
  useUploadSlotDocumentMutation,
} from "../../../../hooks/use-candidate-document-slot";
import { formatSlotSub } from "../../../../lib/format-slot-sub";

/** What the slot accepts (the zone's caption, Figma 5538:80368) — the backend's own limits. */
const ACCEPT = "application/pdf,image/jpeg,image/png";
const MAX_SIZE = 20 * 1024 * 1024;

export interface DocumentSlotDialogProps {
  open: boolean;
  /** The slot to show — kept while the modal fades out, so it closes with its content. */
  tile: SlotTileRead | null;
  /** The candidate — its uuid is the hiring case's, which the upload files into. */
  candidateUuid: string;
  onOpenChange: (open: boolean) => void;
}

/*
 * The slot's file menu — View, Download (a 15-minute signed link). No Delete:
 * the backend wants a reason and refuses generated or signed documents, and
 * the frame draws neither; a new upload replaces the file. A restricted slot
 * the viewer may not open shows its status only — its link route answers 403.
 */

/**
 * A qualification-file slot opened from its tile (Figma 5538:80359): the 660px
 * modal titled with the slot, then — when the slot holds a file — the file
 * row (16px-radius frame, 56px: a 20px file glyph, the file's name and its
 * second line, the ⋮ menu), and always the upload well (dashed, 180px, the
 * 32px share-01 glyph, "Drag and drop files here, or click to browse",
 * "PDF, JPG or PNG"). A slot that expires (the CDL, the medical card) puts an
 * optional "Expiry date" above the well — set it first, it goes out with the
 * file; left empty, the backend reads it off the document. A file dropped or
 * picked uploads at once into the slot (a new version when one is there); the
 * grid refetches. Hired cases upload too — the driver's documents keep landing
 * on the case they were hired from.
 */
export function DocumentSlotDialog({
  open,
  tile,
  candidateUuid,
  onOpenChange,
}: DocumentSlotDialogProps) {
  const canUpdate = useCan(PERMISSIONS.HIRING_DOCUMENT_UPDATE);
  const upload = useUploadSlotDocumentMutation(candidateUuid);
  // One optional field, so no schema: an empty string is "not given".
  const form = useForm<{ expiry_date: string }>({ defaultValues: { expiry_date: "" } });
  const { reset } = form;

  // Each slot opens with an empty date — it belongs to the file about to be picked.
  useEffect(() => {
    if (open) reset({ expiry_date: "" });
  }, [open, tile?.number, reset]);

  const uploadFile = (file: File) => {
    if (!tile) return;
    const expiryDate = tile.expires ? form.getValues("expiry_date") : "";
    upload
      .mutateAsync({ docType: tile.doc_type, file, expiryDate })
      .then(() => reset({ expiry_date: "" }))
      .catch((error: unknown) => showApiErrorToast(error, "Could not upload the file"))
      .finally(() => files.actions.clearFiles());
  };
  // `useFileUpload` calls the latest `onFilesChange`, so the handler sees the slot on screen.
  const files = useUploadFiles({
    multiple: false,
    accept: ACCEPT,
    maxSize: MAX_SIZE,
    onFilesChange: (picked) => {
      const file = picked[0]?.file;
      if (file instanceof File) uploadFile(file);
    },
  });

  const canRead = useCan(PERMISSIONS.HIRING_DOCUMENT_READ);
  const slotDocument = tile?.document ?? null;
  // A restricted document the viewer may not open is status only — no replacing it either.
  const canUpload = canUpdate && slotDocument?.can_open !== false;
  const fileName =
    slotDocument?.display_name || slotDocument?.file?.original_filename || tile?.title || "";
  const canOpenFile = Boolean(slotDocument?.can_open) && canRead;
  const openFile = (mode: "view" | "download") => {
    if (!slotDocument) return;
    openSlotDocument(slotDocument.uuid, mode).catch((error: unknown) =>
      showApiErrorToast(error, "Could not open the file"),
    );
  };

  return (
    <DocumentSlotModal
      open={open && tile !== null}
      onOpenChange={onOpenChange}
      title={tile?.title ?? ""}
      file={
        tile && slotDocument
          ? {
              name: fileName,
              subline: formatSlotSub(tile.sub),
              onView: canOpenFile ? () => openFile("view") : undefined,
              onDownload: canOpenFile ? () => openFile("download") : undefined,
            }
          : null
      }
      beforeUpload={
        tile && canUpload && tile.expires ? (
          <Form {...form}>
            <EditDateField
              control={form.control}
              name="expiry_date"
              label="Expiry date"
              disabled={upload.isPending}
            />
          </Form>
        ) : null
      }
      upload={
        tile && canUpload
          ? { files, isPending: upload.isPending, caption: "PDF, JPG or PNG" }
          : null
      }
    />
  );
}
