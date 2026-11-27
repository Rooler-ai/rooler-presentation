"use client";

import { useId, useState } from "react";

import type { FolderRead } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { FormModal, FormModalFooter, showSuccessToast, UploadDropzone } from "@/shared/ui";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { useUploadClaimFiles } from "../../hooks/use-upload-claim-files";
import { FormErrors } from "../primitives";
import { folderTitle } from "./claim-documents";

/** The folder an upload goes to first: the chosen folder chip, else Other, else the first open one. */
const defaultFolder = (folders: readonly FolderRead[], chosen: string | null): string =>
  (
    folders.find((f) => f.uuid === chosen) ??
    folders.find((f) => f.name === "other") ??
    folders.find((f) => !f.restricted) ??
    folders[0]
  )?.name ?? "";

/**
 * Documents › Files › "Upload" (FRONTEND-320 #7): pick one of the claim's
 * folders, then the files, and they go straight into that folder
 * (`useUploadClaimFiles`, no fallback to another folder). The Files list
 * follows the folder listing. Medical Records is marked restricted: what goes
 * there only the claim owner and people with medical access see.
 */
export function ClaimUploadDialog({
  claimUuid,
  folders,
  chosenFolderUuid,
  open,
  onOpenChange,
}: {
  claimUuid: string;
  folders: readonly FolderRead[];
  /** The folder chip selected in the list, picked first. */
  chosenFolderUuid: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const selectId = useId();
  const [folderName, setFolderName] = useState(() => defaultFolder(folders, chosenFolderUuid));
  const [error, setError] = useState<string | null>(null);
  const files = useUploadFiles({ onFilesChange: () => setError(null) });
  const { upload, isUploading } = useUploadClaimFiles(
    claimUuid,
    folderName ? { name: folderName, fallback: false } : undefined,
  );

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const picked = files.getValidFiles();
    if (!folderName) {
      setError("Choose a folder.");
      return;
    }
    if (picked.length === 0) {
      setError("Choose a file.");
      return;
    }
    // Failures are reported and toasted by the hook.
    const uuids = await upload(picked);
    if (uuids === null) return;
    showSuccessToast(picked.length > 1 ? `${picked.length} files uploaded` : "File uploaded");
    onOpenChange(false);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!isUploading) onOpenChange(next);
      }}
      title="Upload files"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Upload"
          pendingLabel="Uploading…"
          isPending={isUploading}
        />
      }
    >
      <form id={formId} onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={selectId}>Folder</Label>
          <Select
            value={folderName}
            onValueChange={(value) => {
              setFolderName(value);
              setError(null);
            }}
          >
            <SelectTrigger id={selectId} className="w-full">
              <SelectValue placeholder="Choose" />
            </SelectTrigger>
            <SelectContent>
              {folders.map((folder) => (
                <SelectItem key={folder.uuid} value={folder.name}>
                  {folder.restricted ? `${folderTitle(folder)} (restricted)` : folderTitle(folder)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <UploadDropzone files={files} />
        <FormErrors errors={[error]} />
      </form>
    </FormModal>
  );
}
