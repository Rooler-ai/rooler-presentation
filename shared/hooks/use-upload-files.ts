import { useCallback } from "react";

import { useFileUpload, type FileWithPreview } from "@/shared/hooks/use-file-upload";

export interface UseUploadFilesOptions {
  /** Reported on every add/remove — wire it to a form field. */
  onFilesChange?: (files: FileWithPreview[]) => void;
  maxFiles?: number;
  /** Bytes; defaults to 100 MB. */
  maxSize?: number;
  /** `accept` of the underlying input (e.g. `"application/pdf,image/*"`). */
  accept?: string;
  /** `false`: one file, and a new pick replaces it (`maxFiles` is then ignored). */
  multiple?: boolean;
}

/**
 * Dropzone state for a create form's attachments — `useFileUpload` plus the
 * keyboard handler the zone needs and the `File[]` a submit wants. Pair it with
 * `UploadDropzone` (`@/shared/ui`), which takes this object whole.
 */
export function useUploadFiles({
  onFilesChange,
  maxFiles = 10,
  maxSize = 100 * 1024 * 1024,
  accept,
  multiple = true,
}: UseUploadFilesOptions = {}) {
  const [state, actions] = useFileUpload({
    multiple,
    maxFiles,
    maxSize,
    accept,
    onFilesChange,
  });

  const { openFileDialog } = actions;

  const handleDropZoneKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openFileDialog();
      }
    },
    [openFileDialog],
  );

  /** The picked files as plain `File`s — previews and remote stubs dropped. */
  const getValidFiles = useCallback(
    () =>
      state.files
        .map((entry) => (entry.file instanceof File ? entry.file : null))
        .filter((file): file is File => file !== null),
    [state.files],
  );

  return { state, actions, handleDropZoneKeyDown, getValidFiles };
}

export type UploadFiles = ReturnType<typeof useUploadFiles>;
