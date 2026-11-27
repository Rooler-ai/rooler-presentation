"use client";

import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent } from "react";

import type {
  EsignFieldRead,
  EsignFormDetail,
  EsignFormSaved,
} from "@/shared/api/generated/models";
import { getErrorMessage, isValidationError } from "@/shared/lib/errors";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconAlertTriangle, IconUpload01, IconXClose } from "@/shared/ui/icons";

import { usePdfDocument } from "../hooks/use-pdf-document";
import {
  useEsignFormFieldsQuery,
  useEsignFormPdfQuery,
  usePdfFieldsMutations,
} from "../hooks/use-pdf-fields";
import {
  hasDriverSignature,
  parsePlacements,
  pdfFileError,
  placeField,
  savedToastText,
  toPlacementsPayload,
  type PdfPlacement,
} from "../lib/placement";
import { FieldPalette } from "./field-palette";
import { PdfPage } from "./pdf-page";

/** Only these groups go on a PDF (all three are accepted by `check_placements`). */
const PLACEABLE_GROUPS = new Set(["driver", "carrier", "rooler"]);

type LocalPlacement = { id: string; placement: PdfPlacement };

let nextLocalId = 0;
const withIds = (placements: PdfPlacement[]): LocalPlacement[] =>
  placements.map((placement) => ({ id: `p${(nextLocalId += 1)}`, placement }));

export interface PdfFieldPlacerProps {
  formUuid: string;
  /** `GET /esign/forms/{uuid}` of an imported PDF (`source: "pdf"`). */
  form: EsignFormDetail;
  canEdit: boolean;
  /** After a save or a PDF replace, with `{form, rebuilt_packages}`. */
  onSaved?: (saved: EsignFormSaved) => void;
}

/**
 * Field placement on an imported PDF (docs/guides/esign/handoff.md
 * "Importing a PDF"): its pages from `GET /esign/forms/{uuid}/pdf` (pdf.js),
 * the fields of `GET /esign/forms/fields` dragged onto them, saved as
 * `placements` (percent of the page) with `PUT /esign/forms/{uuid}`; "Replace
 * PDF" uploads a new version (`POST /esign/forms/{uuid}/pdf`), the fields stay.
 * Read-only without `canEdit`.
 */
export function PdfFieldPlacer({ formUuid, form, canEdit, onSaved }: PdfFieldPlacerProps) {
  const fieldsQuery = useEsignFormFieldsQuery();
  const pdfQuery = useEsignFormPdfQuery(formUuid, form.version);
  const { doc, pages, failed } = usePdfDocument(pdfQuery.data);
  const { save, replacePdf } = usePdfFieldsMutations(formUuid);

  // Local edits start from the form. Another form, or a new version while nothing
  // is unsaved, restarts them; a refetch never wipes unsaved boxes.
  const versionKey = `${form.uuid}:${form.version}`;
  const [seenVersion, setSeenVersion] = useState(versionKey);
  const [items, setItems] = useState(() => withIds(parsePlacements(form.placements)));
  const [dirty, setDirty] = useState(false);
  if (seenVersion !== versionKey) {
    setSeenVersion(versionKey);
    if (!dirty || !seenVersion.startsWith(`${form.uuid}:`)) {
      setItems(withIds(parsePlacements(form.placements)));
      setDirty(false);
    }
  }

  const [armedKey, setArmedKey] = useState<string | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const replaceHintId = useId();

  const fields = useMemo(
    () => (fieldsQuery.data ?? []).filter((f) => PLACEABLE_GROUPS.has(f.group)),
    [fieldsQuery.data],
  );
  const fieldsByKey = useMemo(
    () => new Map<string, EsignFieldRead>(fields.map((f) => [f.key, f])),
    [fields],
  );
  const armed = armedKey ? (fieldsByKey.get(armedKey) ?? null) : null;
  const editable = canEdit && !save.isPending && !replacePdf.isPending;
  const placements = items.map((i) => i.placement);

  // The pages column's width: every page is drawn that wide.
  const [columnEl, setColumnEl] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!columnEl) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(columnEl);
    return () => observer.disconnect();
  }, [columnEl]);

  // Escape drops the picked field.
  useEffect(() => {
    if (!armedKey) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setArmedKey(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [armedKey]);

  const edit = (next: LocalPlacement[]) => {
    setItems(next);
    setDirty(true);
    setInlineError(null);
  };

  const onPlace = (pageNumber: number) => (key: string, at: { x: number; y: number }) => {
    const field = fieldsByKey.get(key);
    const size = pages[pageNumber - 1];
    if (!field || !size) return;
    edit([
      ...items,
      ...withIds([placeField({ field: key, type: field.type }, pageNumber, at, size)]),
    ]);
    setArmedKey(null);
  };

  const onChange = (id: string, placement: PdfPlacement) =>
    edit(items.map((i) => (i.id === id ? { id, placement } : i)));

  const onRemove = (id: string) => edit(items.filter((i) => i.id !== id));

  const onSave = () => {
    setInlineError(null);
    const body = toPlacementsPayload(
      placements,
      (key) => fieldsByKey.get(key)?.takes_label ?? true,
    );
    save.mutate(body, {
      onSuccess: (saved) => {
        setDirty(false);
        showSuccessToast(savedToastText(saved, "fields"));
        onSaved?.(saved);
      },
      onError: (error) => {
        if (isValidationError(error)) setInlineError(getErrorMessage(error));
        else showApiErrorToast(error, "Couldn't save the fields");
      },
    });
  };

  const onFilePicked = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const problem = pdfFileError(file);
    if (problem) {
      setInlineError(problem);
      return;
    }
    setInlineError(null);
    replacePdf.mutate(file, {
      onSuccess: (saved) => {
        setItems(withIds(parsePlacements(saved.form.placements)));
        setDirty(false);
        showSuccessToast(savedToastText(saved, "pdf"));
        onSaved?.(saved);
      },
      onError: (error) => {
        if (isValidationError(error)) setInlineError(getErrorMessage(error));
        else showApiErrorToast(error, "Couldn't replace the PDF");
      },
    });
  };

  const pagesBody = () => {
    if (pdfQuery.isError) {
      return (
        <CompactErrorFallback
          message="Couldn't load the PDF"
          onRetry={() => void pdfQuery.refetch()}
        />
      );
    }
    if (failed) return <CompactErrorFallback message="Couldn't show this PDF" />;
    if (!doc || width <= 0) {
      return <Skeleton className="aspect-[8.5/11] w-full rounded-sm" />;
    }
    return pages.map((size, i) => {
      const pageNumber = i + 1;
      return (
        <PdfPage
          key={pageNumber}
          doc={doc}
          pageNumber={pageNumber}
          pageCount={pages.length}
          size={size}
          width={width}
          placements={items
            .filter((item) => item.placement.page === pageNumber)
            .map(({ id, placement }) => ({ id, placement }))}
          fieldsByKey={fieldsByKey}
          editable={editable}
          armed={editable ? armed : null}
          hintId={hintId}
          onPlace={onPlace(pageNumber)}
          onChange={onChange}
          onRemove={onRemove}
        />
      );
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {canEdit ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {dirty ? (
            <span id={replaceHintId} className="mr-auto text-[13px] text-label-secondary">
              Unsaved changes. Save them before replacing the PDF.
            </span>
          ) : null}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={onFilePicked}
          />
          <Button
            variant="outline"
            disabled={dirty || !editable}
            aria-describedby={dirty ? replaceHintId : undefined}
            onClick={() => fileInputRef.current?.click()}
          >
            <IconUpload01 className="size-4" aria-hidden />
            {replacePdf.isPending ? "Uploading…" : "Replace PDF"}
          </Button>
          <Button disabled={!dirty || !editable} onClick={onSave}>
            {save.isPending ? "Saving…" : "Save fields"}
          </Button>
        </div>
      ) : null}

      {!hasDriverSignature(placements) ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[10px] border border-accent-orange/30 bg-accent-orange/5 px-3.5 py-3 text-[13px] text-label"
        >
          <IconAlertTriangle className="mt-0.5 size-4 flex-none text-accent-orange" aria-hidden />
          <span>
            Place where the driver signs; until then this document can&apos;t go in a package.
          </span>
        </div>
      ) : null}

      {inlineError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[10px] border border-accent-red/30 bg-accent-red/5 px-3.5 py-3 text-[13px] text-label"
        >
          <IconXClose className="mt-0.5 size-4 flex-none text-accent-red" aria-hidden />
          <span>{inlineError}</span>
        </div>
      ) : null}

      {fieldsQuery.isError && canEdit ? (
        <CompactErrorFallback
          message="Couldn't load the fields"
          onRetry={() => void fieldsQuery.refetch()}
        />
      ) : null}

      <div className="flex flex-col items-start gap-5 lg:flex-row">
        {canEdit ? (
          <FieldPalette
            fields={fields}
            loading={fieldsQuery.isPending}
            armed={armedKey}
            onArm={setArmedKey}
          />
        ) : null}
        <div ref={setColumnEl} className="flex w-full min-w-0 flex-1 flex-col gap-4">
          <ReportingBoundary name="esign-pdf-pages" variant="compact">
            {pagesBody()}
          </ReportingBoundary>
        </div>
      </div>

      <p id={hintId} className="sr-only">
        Drag to move it. Arrow keys move it; Shift and the arrow keys resize it; Delete removes it.
      </p>
    </div>
  );
}
