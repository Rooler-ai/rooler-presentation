"use client";

import { useEffect, useState } from "react";

import type { BodyCrashesAddCrashFileKind } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { FormModal, UploadDropzone, showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";

import { useAddCrashFileMutation } from "../../hooks/use-crash-mutations";
import { CRASH_FILE_KIND_LABELS } from "../../lib/crash-format";

/** What each kind accepts (handoff 03, `POST …/files`). */
const KIND_ACCEPT: Record<BodyCrashesAddCrashFileKind, { accept?: string; caption: string }> = {
  police_report: { accept: "application/pdf,image/*", caption: "PDF or photo" },
  photo: { accept: "image/*", caption: "Photo" },
  video: { accept: "video/*", caption: "Video" },
  insurer_form: { accept: "application/pdf,image/*", caption: "PDF or photo" },
  other: { caption: "Any file" },
};

const KINDS = Object.keys(KIND_ACCEPT) as BodyCrashesAddCrashFileKind[];

/**
 * "Add a file" on the crash page: pick the kind, drop one file. 660px, as
 * every upload modal. `initialKind` picks the kind it opens on (the Documents
 * tab's "State crash report · Upload it" opens on the police report).
 */
export function AddCrashFileDialog({
  crashUuid,
  open,
  onOpenChange,
  initialKind = "police_report",
}: {
  crashUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialKind?: BodyCrashesAddCrashFileKind;
}) {
  const [kind, setKind] = useState<BodyCrashesAddCrashFileKind>(initialKind);
  const files = useUploadFiles({ multiple: false, accept: KIND_ACCEPT[kind].accept });
  const { clearFiles } = files.actions;
  const picked = files.getValidFiles()[0] ?? null;
  const upload = useAddCrashFileMutation();

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    clearFiles();
  }, [open, clearFiles, initialKind]);

  const onUpload = () => {
    if (!picked) return;
    upload.mutate(
      { crashUuid, kind, file: picked },
      {
        onSuccess: () => onOpenChange(false),
        onError: (error) => showApiErrorToast(error, "Couldn't upload the file."),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!upload.isPending) onOpenChange(next);
      }}
      title="Add a file"
      size="md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 min-w-20 rounded-xl"
            disabled={upload.isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 min-w-20 gap-1.5 rounded-xl px-4"
            disabled={upload.isPending || !picked}
            onClick={onUpload}
          >
            {upload.isPending ? <Spinner className="size-4" /> : null}
            Upload
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Select
          value={kind}
          onValueChange={(value) => {
            setKind(value as BodyCrashesAddCrashFileKind);
            clearFiles();
          }}
          disabled={upload.isPending}
        >
          <SelectTrigger aria-label="What it is" className="h-[50px] rounded-xl border-line">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {KINDS.map((value) => (
              <SelectItem key={value} value={value}>
                {CRASH_FILE_KIND_LABELS[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <UploadDropzone
          files={files}
          title="Drag and drop the file here, or click to browse"
          caption={KIND_ACCEPT[kind].caption}
          disabled={upload.isPending}
        />
      </div>
    </FormModal>
  );
}
