"use client";

import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import { safetyTicketsDiscardExtractUploads } from "@/shared/api/generated/safety-tickets/safety-tickets";
import { getApiErrorMessage, httpStatusOf, logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";

import {
  DOCUMENT_READ_INLINE_STATUSES,
  createReadUploads,
  discardBatches,
  documentReadErrorFallback,
  type ReadUploads,
} from "../model/document-read";

/**
 * How long a read may take. OCR plus the model call over six photos runs well
 * past the client's 30-second default, and the request is synchronous.
 */
export const DOCUMENT_READ_TIMEOUT_MS = 180_000;

/** `POST /safety/citations/extract/discard`, fire-and-forget: a failure never reaches the person. */
function discardReadUploads(fileUuids: readonly string[]): void {
  for (const file_uuids of discardBatches(fileUuids)) {
    safetyTicketsDiscardExtractUploads({ file_uuids }).catch((error: unknown) => {
      logger.captureException(error, { source: "useSafetyDocumentRead.discard" });
    });
  }
}

/**
 * The unsaved read's stored files, owned by the form so it can call `keep()`
 * when the save succeeds (before it unmounts). Unmounting discards whatever is
 * still held, which covers every way of closing the dialog.
 */
export function useReadUploads(): ReadUploads {
  const [uploads] = useState(() => createReadUploads(discardReadUploads));
  useEffect(() => () => uploads.discard(), [uploads]);
  return uploads;
}

/**
 * Read a ticket or an MVR into a draft for one driver (`citation:manage`;
 * `canRead` says whether to offer it). `readFn` is the slice's generated call
 * (`safetyTicketsExtractCitation` / `safetyTicketsExtractMvr`).
 *
 * The answer is dropped when the driver changed while it ran, so driver A's
 * draft and file never land on driver B's form. A 400 ("retake it in better
 * light…"), 404 (a driver outside the selected companies) or 422 (no file,
 * more than six) is kept as `error` with the server's own sentence for the
 * form to show in place; anything else is toasted. The error clears on a new
 * read or a new driver.
 *
 * `uploads` tracks the files each read stores on the driver (`filesOf` picks
 * them from the answer): a new read replaces the earlier one's, and a new
 * driver discards them. A read that lands after the driver changed or the
 * form closed is discarded straight away.
 */
export function useSafetyDocumentRead<T>(
  driverUuid: string,
  readFn: (files: File[], driverUuid: string) => Promise<T>,
  { uploads, filesOf }: { uploads: ReadUploads; filesOf: (result: T) => readonly string[] },
) {
  const canRead = useCan(PERMISSIONS.CITATION_MANAGE);
  const [error, setError] = useState<string | null>(null);
  const currentDriver = useRef(driverUuid);
  useEffect(() => {
    setError(null);
    if (currentDriver.current === driverUuid) return;
    currentDriver.current = driverUuid;
    uploads.discard();
  }, [driverUuid, uploads]);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const mutation = useMutation({
    mutationFn: async (vars: { files: File[]; driverUuid: string }) => {
      const result = await readFn(vars.files, vars.driverUuid);
      // Here and not in onSuccess: `mutate`'s callbacks don't run after an unmount.
      const stale = !mounted.current || vars.driverUuid !== currentDriver.current;
      if (stale) discardReadUploads(filesOf(result));
      return { result, stale };
    },
  });
  const { mutate } = mutation;

  const read = useCallback(
    (files: File[], onRead: (result: T) => void) => {
      if (!canRead || !driverUuid || files.length === 0) return;
      setError(null);
      const startedFor = driverUuid;
      mutate(
        { files, driverUuid: startedFor },
        {
          onSuccess: ({ result, stale }) => {
            if (stale) return;
            uploads.replace(filesOf(result));
            onRead(result);
          },
          onError: (err) => {
            if (startedFor !== currentDriver.current) return;
            const status = httpStatusOf(err);
            if (status !== undefined && DOCUMENT_READ_INLINE_STATUSES.has(status)) {
              setError(getApiErrorMessage(err, documentReadErrorFallback(status)));
              return;
            }
            showApiErrorToast(err, "Couldn't read the document.");
          },
        },
      );
    },
    [canRead, driverUuid, filesOf, mutate, uploads],
  );

  return { read, isReading: mutation.isPending, error, canRead };
}
