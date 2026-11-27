"use client";

import { useState } from "react";

import { fileManagementGetFileUrl } from "@/shared/api/generated/file-management/file-management";
import type { DocumentFileRead, FolderRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { downloadStoredFile, logger } from "@/shared/lib";
import { formatDateTime } from "@/shared/lib/format";
import { formatRelativeDayTime } from "@/shared/lib/format-relative-day-time";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconDownload01, IconEye, IconFile06, IconLock01, IconUpload01 } from "@/shared/ui/icons";

import { RESTRICTED_LABEL } from "../../lib/claim-activity";
import {
  filesEmptyText,
  filesInFolder,
  folderTitle,
  type IncidentRecordFile,
} from "./claim-documents";
import { ClaimUploadDialog } from "./claim-upload-dialog";

const chipClass =
  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-sm/5 font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary";

/**
 * "Files" on the claim's Documents tab (Part 3 S17.11, FRONTEND-320 #26): the
 * claim's files newest first, each with the entry it came from ("{entry
 * title} · {who}", or the folder it was filed in) and its time, View and
 * Download. The folders above the list filter it (All, then the claim kind's
 * folders with their counts); Medical Records carries a lock and
 * "Restricted" (#23) — for a viewer without medical access it's empty, and
 * says who sees it. A restricted file carries "Owner and HR only".
 * Under "All", after the claim's own files, the incident file's records that
 * hold files, "From the incident file" (#7). "Upload" (with `claimUuid`)
 * picks a folder and the files for it.
 */
export function ClaimFilesSection({
  files,
  folders,
  isLoading,
  isError,
  recordFiles = [],
  claimUuid,
}: {
  files: readonly DocumentFileRead[];
  folders: readonly FolderRead[];
  isLoading: boolean;
  isError: boolean;
  /** The incident file's record files the claim doesn't list itself. */
  recordFiles?: readonly IncidentRecordFile[];
  /** Set when the viewer may upload: shows "Upload". */
  claimUuid?: string;
}) {
  const [folderUuid, setFolderUuid] = useState<string | null>(null);
  const [uploading, setUploading] = useState({ open: false, key: 0 });
  const folder = folders.find((f) => f.uuid === folderUuid) ?? null;
  const shown = filesInFolder(files, folder);
  const fromFile = folder ? [] : recordFiles;
  const empty = shown.length === 0 && fromFile.length === 0;

  return (
    <section aria-labelledby="claim-files-title" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="claim-files-title" className="text-lg/6.5 font-medium text-label">
          Files
        </h2>
        {claimUuid && folders.length > 0 ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-xl px-3 shadow-none"
            onClick={() => setUploading((state) => ({ open: true, key: state.key + 1 }))}
          >
            <IconUpload01 aria-hidden />
            Upload
          </Button>
        ) : null}
      </div>
      {folders.length > 0 ? (
        <div role="group" aria-label="Folders" className="flex flex-wrap gap-1.5">
          <FolderChip
            label="All"
            count={files.length + recordFiles.length}
            active={folder === null}
            onClick={() => setFolderUuid(null)}
          />
          {folders.map((f) => (
            <FolderChip
              key={f.uuid}
              label={folderTitle(f)}
              count={f.files?.length ?? 0}
              restricted={Boolean(f.restricted)}
              active={f.uuid === folderUuid}
              onClick={() => setFolderUuid(f.uuid === folderUuid ? null : f.uuid)}
            />
          ))}
        </div>
      ) : null}
      {isLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-14 rounded-2xl" />
          <Skeleton className="h-14 rounded-2xl" />
          <Skeleton className="h-14 rounded-2xl" />
        </div>
      ) : isError ? (
        <p className="text-sm/5 font-medium text-label-tertiary">Couldn’t load the files.</p>
      ) : empty ? (
        <p className="text-sm/5 font-medium text-label-tertiary">{filesEmptyText(folder)}</p>
      ) : (
        <ul aria-label="Files" className="flex flex-col gap-2">
          {shown.map((file) => (
            <FileRow key={file.uuid} file={file} />
          ))}
          {fromFile.map((file) =>
            file.uuid ? (
              <FileRow
                key={file.key}
                file={{ uuid: file.uuid, name: file.name, from: file.from, at: null }}
              />
            ) : (
              <li
                key={file.key}
                className="flex items-center gap-3 rounded-2xl border border-line bg-surface-card px-3 py-2"
              >
                <IconFile06 className="size-5 shrink-0 text-label-tertiary" aria-hidden />
                <div className="flex min-w-0 flex-1 flex-col text-sm/5">
                  <span className="truncate font-semibold text-label">{file.name}</span>
                  <span className="truncate font-medium text-label-tertiary" title={file.from}>
                    {file.from}
                  </span>
                </div>
              </li>
            ),
          )}
        </ul>
      )}
      {claimUuid && uploading.key > 0 ? (
        <ClaimUploadDialog
          key={uploading.key}
          claimUuid={claimUuid}
          folders={folders}
          chosenFolderUuid={folderUuid}
          open={uploading.open}
          onOpenChange={(open) => setUploading((state) => ({ ...state, open }))}
        />
      ) : null}
    </section>
  );
}

function FolderChip({
  label,
  count,
  active,
  restricted = false,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  restricted?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        chipClass,
        active
          ? "border-primary bg-surface text-label"
          : "border-line bg-surface-secondary text-label-secondary hover:bg-surface",
      )}
    >
      <span>{label}</span>
      {restricted ? (
        <span className="inline-flex items-center gap-1 text-label-tertiary">
          <IconLock01 className="size-3.5" aria-hidden />
          Restricted
        </span>
      ) : null}
      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-tertiary px-1.5 text-[10px]/3.5 font-semibold text-label">
        {count}
      </span>
    </button>
  );
}

function FileRow({ file }: { file: DocumentFileRead }) {
  const name = file.name?.trim() || "File";

  // View opens the signed link in a tab opened inside the click, so it isn't blocked.
  const view = () => {
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    fileManagementGetFileUrl(file.uuid)
      .then(({ url }) => {
        if (tab) tab.location.href = url;
        else window.open(url, "_blank", "noopener,noreferrer");
      })
      .catch((error: unknown) => {
        tab?.close();
        logger.captureException(error, { source: "safety-claim-detail/file-view" });
        showApiErrorToast(error, `Couldn't open ${name}.`);
      });
  };

  const download = () =>
    void downloadStoredFile(file.uuid).catch((error: unknown) => {
      logger.captureException(error, { source: "safety-claim-detail/file-download" });
      showApiErrorToast(error, `Couldn't download ${name}.`);
    });

  return (
    <li className="flex items-center gap-3 rounded-2xl border border-line bg-surface-card px-3 py-2">
      <IconFile06 className="size-5 shrink-0 text-label-tertiary" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col text-sm/5">
        <span className="truncate font-semibold text-label" title={name}>
          {name}
        </span>
        {file.from ? (
          <span className="truncate font-medium text-label-tertiary" title={file.from}>
            {file.from}
          </span>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {file.restricted ? (
          <span className="inline-flex h-6 items-center rounded-lg border border-line bg-surface px-2 text-xs/4.5 font-medium whitespace-nowrap text-label-secondary">
            {RESTRICTED_LABEL}
          </span>
        ) : null}
        {file.at ? (
          <time
            dateTime={file.at}
            title={formatDateTime(file.at)}
            className="inline-flex h-6 items-center rounded-lg border border-line bg-surface px-2 text-xs/5 font-medium whitespace-nowrap text-label-tertiary"
          >
            {formatRelativeDayTime(file.at)}
          </time>
        ) : null}
        <IconAction label={`View ${name}`} onClick={view}>
          <IconEye className="size-4" />
        </IconAction>
        <IconAction label={`Download ${name}`} onClick={download}>
          <IconDownload01 className="size-4" />
        </IconAction>
      </div>
    </li>
  );
}

function IconAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-secondary text-label transition-colors hover:bg-surface-tertiary"
    >
      {children}
    </button>
  );
}
