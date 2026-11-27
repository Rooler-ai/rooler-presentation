"use client";

import { useMemo } from "react";

import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { getApiErrorMessage } from "@/shared/lib";
import { Spinner } from "@/shared/ui/components/spinner";

import { useEsignFormPreview } from "../hooks/use-esign-form";
import { EsignPdfFrame } from "./esign-pdf-frame";

/** The live preview waits this long after the last keystroke. */
const PREVIEW_DEBOUNCE_MS = 1500;

/**
 * The unsaved text as the PDF Rooler will send (`POST /esign/forms/preview`),
 * each field's label in its box. A render error (an unknown field…) shows here
 * as sent rather than as a toast — it comes and goes while typing.
 */
export function EsignFormPreviewPanel({
  name,
  contentHtml,
}: {
  name: string;
  contentHtml: string;
}) {
  const body = useMemo(() => ({ name, content_html: contentHtml }), [name, contentHtml]);
  const debounced = useDebouncedValue(body, PREVIEW_DEBOUNCE_MS);
  const preview = useEsignFormPreview(
    debounced.name.trim() && debounced.content_html ? debounced : null,
  );
  const waiting = debounced !== body || preview.isFetching;

  return (
    <section aria-label="Preview" className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex h-6 items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-label">Preview</h3>
        {waiting ? (
          <span className="flex items-center gap-1.5 text-xs text-label-tertiary">
            <Spinner className="size-3" />
            Updating
          </span>
        ) : null}
      </div>
      <EsignPdfFrame
        title="Document preview"
        blob={preview.isError ? null : preview.data}
        isLoading={preview.isLoading}
        error={
          preview.isError ? getApiErrorMessage(preview.error, "Couldn't render the preview.") : null
        }
      />
    </section>
  );
}
