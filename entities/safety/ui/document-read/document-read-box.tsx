"use client";

import { useRef, useState } from "react";

import { formatBytes } from "@/shared/hooks/use-file-upload";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAttachment01, IconFileSearch01, IconXClose } from "@/shared/ui/icons";

import {
  DOCUMENT_READ_ACCEPT,
  DOCUMENT_READ_MAX_FILES,
  addReadFiles,
} from "../../model/document-read";
import { SafetyInlineError } from "../safety-inline-error";
import { useElapsedSeconds } from "./use-elapsed-seconds";

/**
 * The "read it into the form" box of a Safety form (a ticket's photos, an
 * MVR): pick 1–6 PDFs or photos (kept here, nothing is uploaded until Read),
 * then Read hands them to `onRead`. While the read runs the box shows a
 * spinner with the seconds so far — it can take a minute — and the caller
 * holds the rest of the form. `error` is the read's in-place sentence
 * (`useSafetyDocumentRead`). Without a driver it waits for one: the files are
 * stored on the driver.
 */
export function DocumentReadBox({
  title,
  caption,
  readLabel,
  readingLabel,
  driverUuid,
  isReading,
  error,
  hasRead,
  onRead,
  disabled,
}: {
  title: string;
  caption: string;
  /** "Read the ticket" */
  readLabel: string;
  /** "Reading the ticket…" */
  readingLabel: string;
  driverUuid: string;
  isReading: boolean;
  error: string | null;
  /** A read already filled the form: the button says "Read again". */
  hasRead?: boolean;
  onRead: (files: File[]) => void;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [refused, setRefused] = useState<string | null>(null);
  const seconds = useElapsedSeconds(isReading);
  const full = files.length >= DOCUMENT_READ_MAX_FILES;

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-secondary p-3">
      <div className="flex items-start gap-2">
        <IconFileSearch01 className="mt-0.5 size-5 shrink-0 text-label-secondary" aria-hidden />
        <div className="flex min-w-0 flex-col">
          <p className="text-sm/5 font-semibold text-label">{title}</p>
          <p className="text-[13px]/5 text-label-secondary">{caption}</p>
        </div>
      </div>

      {files.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${index}`}
              className="flex min-h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3 py-1"
            >
              <IconAttachment01 className="size-4 shrink-0 text-label-tertiary" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-sm/5 text-label">{file.name}</span>
              <span className="shrink-0 text-xs/4 text-label-tertiary">
                {formatBytes(file.size, 1)}
              </span>
              <Button
                type="button"
                variant="ghost"
                className="size-7 rounded-lg p-0"
                aria-label={`Remove ${file.name}`}
                disabled={disabled || isReading}
                onClick={() => {
                  setFiles((current) => current.filter((_, i) => i !== index));
                  setRefused(null);
                }}
              >
                <IconXClose className="size-4" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      {isReading ? (
        <div role="status" className="flex flex-wrap items-center gap-x-2 gap-y-0.5 py-1">
          <Spinner className="size-4" />
          <p className="text-sm/5 text-label">
            {readingLabel} <span className="text-label-tertiary tabular-nums">{seconds}s</span>
          </p>
          <p className="text-[13px]/5 text-label-secondary">
            This can take a minute. Keep this window open.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-9 gap-1.5 rounded-xl border-line px-3 shadow-none"
            disabled={disabled || full || !driverUuid}
            onClick={() => input.current?.click()}
          >
            <IconAttachment01 className="size-4" aria-hidden />
            {files.length > 0 ? "Add more" : "Pick files"}
          </Button>
          <Button
            type="button"
            className="h-9 rounded-xl px-3"
            disabled={disabled || files.length === 0 || !driverUuid}
            onClick={() => onRead(files)}
          >
            {hasRead ? "Read again" : readLabel}
          </Button>
          <span className="text-[13px]/5 text-label-tertiary">
            {driverUuid
              ? `PDF or photos, up to ${DOCUMENT_READ_MAX_FILES} files, 20 MB each.`
              : "Pick the driver first."}
          </span>
          <input
            ref={input}
            type="file"
            multiple
            accept={DOCUMENT_READ_ACCEPT}
            className="hidden"
            onChange={(event) => {
              const picked = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (picked.length === 0) return;
              const next = addReadFiles(files, picked);
              setFiles(next.files);
              setRefused(next.refused);
            }}
          />
        </div>
      )}

      {refused ? <p className="text-[13px]/5 text-accent-orange">{refused}</p> : null}
      <SafetyInlineError>{error}</SafetyInlineError>
    </div>
  );
}
