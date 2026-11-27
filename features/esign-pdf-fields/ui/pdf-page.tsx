"use client";

import { useRef, type DragEvent, type KeyboardEvent, type MouseEvent } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

import type { EsignFieldRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";

import { toPercent, type PageSize, type PdfPlacement } from "../lib/placement";
import { FIELD_DRAG_TYPE } from "./field-palette";
import { PdfPageCanvas } from "./pdf-page-canvas";
import { PlacementBox } from "./placement-box";

export interface PdfPageProps {
  doc: PDFDocumentProxy;
  pageNumber: number;
  pageCount: number;
  /** The page's size in PDF points (its aspect ratio). */
  size: PageSize;
  width: number;
  /** This page's placements, each with its local id. */
  placements: { placement: PdfPlacement; id: string }[];
  fieldsByKey: Map<string, EsignFieldRead>;
  editable: boolean;
  /** The field picked in the palette, waiting for a click on a page. */
  armed: EsignFieldRead | null;
  hintId: string;
  /** Places `field` centred on `at` (percent of this page). */
  onPlace: (field: string, at: { x: number; y: number }) => void;
  onChange: (id: string, next: PdfPlacement) => void;
  onRemove: (id: string) => void;
}

/** One page: the canvas plus the boxes on it; takes drops and armed clicks. */
export function PdfPage({
  doc,
  pageNumber,
  pageCount,
  size,
  width,
  placements,
  fieldsByKey,
  editable,
  armed,
  hintId,
  onPlace,
  onChange,
  onRemove,
}: PdfPageProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  const pointAt = (clientX: number, clientY: number) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return { x: 50, y: 50 };
    return {
      x: toPercent(clientX - rect.left, rect.width),
      y: toPercent(clientY - rect.top, rect.height),
    };
  };

  const canPlace = editable && armed !== null;

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!editable || !event.dataTransfer.types.includes(FIELD_DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    const key = event.dataTransfer.getData(FIELD_DRAG_TYPE);
    if (!editable || !key) return;
    event.preventDefault();
    onPlace(key, pointAt(event.clientX, event.clientY));
  };

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!canPlace) return;
    onPlace(armed.key, pointAt(event.clientX, event.clientY));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!canPlace || event.target !== event.currentTarget) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onPlace(armed.key, { x: 50, y: 50 });
  };

  return (
    <div
      className="relative w-full overflow-visible rounded-sm bg-surface shadow-sm ring-1 ring-line"
      style={{ aspectRatio: `${size.width} / ${size.height}` }}
    >
      <PdfPageCanvas doc={doc} pageNumber={pageNumber} width={width} />
      <div
        ref={overlayRef}
        role={canPlace ? "button" : "region"}
        tabIndex={canPlace ? 0 : undefined}
        aria-label={
          canPlace
            ? `Place ${armed.label} on page ${pageNumber}`
            : `Page ${pageNumber} of ${pageCount}`
        }
        onDragOver={onDragOver}
        onDrop={onDrop}
        onClick={onClick}
        onKeyDown={onKeyDown}
        className={cn(
          "absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-ring",
          canPlace && "cursor-crosshair",
        )}
      >
        {placements.map(({ placement, id }) => (
          <PlacementBox
            key={id}
            placement={placement}
            field={fieldsByKey.get(placement.field)}
            pageRef={overlayRef}
            editable={editable}
            hintId={hintId}
            onChange={(next) => onChange(id, next)}
            onRemove={() => onRemove(id)}
          />
        ))}
      </div>
    </div>
  );
}
