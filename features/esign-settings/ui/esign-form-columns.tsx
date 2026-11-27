"use client";

import { ESIGN_TONE_TEXT_CLASS, type EsignTone } from "@/entities/esign";
import type { EsignFormRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { GridRowIconButton, OutlineStatusBadge, ScopedLink, TruncatedText } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { IconEdit02, IconEye, IconTrash01 } from "@/shared/ui/icons";

import { esignDocumentEditorHref } from "../model/document-forms";
import {
  ESIGN_NEEDS_FIELDS_LABEL,
  ESIGN_STARTER_DRAFT_LABEL,
  ESIGN_UPDATE_AVAILABLE_LABEL,
  esignBlanksLabel,
  esignFormSourceMeta,
} from "../model/labels";

type Row = EsignFormRead;

/** A document's chips under its name (Figma 6452:121478): source, then what needs doing. */
function formChips(doc: Row): { label: string; tone: EsignTone }[] {
  const blanks = esignBlanksLabel(doc.blanks);
  return [
    esignFormSourceMeta(doc.source),
    ...(doc.is_starter_draft ? [{ label: ESIGN_STARTER_DRAFT_LABEL, tone: "amber" as const }] : []),
    ...(blanks ? [{ label: blanks, tone: "amber" as const }] : []),
    ...(doc.needs_fields ? [{ label: ESIGN_NEEDS_FIELDS_LABEL, tone: "red" as const }] : []),
    ...(doc.starter_update_available
      ? [{ label: ESIGN_UPDATE_AVAILABLE_LABEL, tone: "blue" as const }]
      : []),
  ];
}

const DASH = <span className="text-sm text-muted-foreground">—</span>;

/** A grey bar in a line box of the loaded text's height. */
const bar = (className: string) => (
  <span aria-hidden className="flex h-5 w-full items-center">
    <Skeleton className={cn("h-3.5 max-w-full rounded-md", className)} />
  </span>
);

/**
 * The Documents tab's columns (Figma 6410:112931): Document (name over its
 * chips) · Rule · Version · In packages, then the row's round Edit (View for
 * an IRS form or without `signature:send`) and Delete buttons in a column of
 * their own, as the frame draws them. The library is short and unpaged, so
 * nothing sorts on the server; the order is the backend's.
 */
export function getEsignFormColumns({
  canSend,
  onDelete,
}: {
  canSend: boolean;
  onDelete: (doc: Row) => void;
}): ColumnDef<Row>[] {
  return [
    {
      id: "document",
      header: "Document",
      accessorFn: (row) => row.name,
      size: 420,
      minSize: 280,
      enableSorting: false,
      meta: {
        grow: true,
        skeleton: (rowIndex) => (
          <span className="flex w-full flex-col gap-0.5">
            {bar(rowIndex % 2 ? "w-[45%]" : "w-[60%]")}
            <span className="flex gap-1">
              <Skeleton aria-hidden className="h-[26px] w-14 rounded-[10px]" />
              <Skeleton aria-hidden className="h-[26px] w-40 rounded-[10px]" />
            </span>
          </span>
        ),
      },
      cell: ({ row: { original: doc } }) => (
        <div className="flex min-w-0 flex-col gap-0.5 py-1">
          <TruncatedText className="text-sm/5 font-medium text-label">{doc.name}</TruncatedText>
          <div className="flex flex-wrap gap-1">
            {formChips(doc).map((chip) => (
              <OutlineStatusBadge
                key={chip.label}
                label={chip.label}
                className={cn("h-[26px] rounded-[10px] px-2", ESIGN_TONE_TEXT_CLASS[chip.tone])}
              />
            ))}
          </div>
        </div>
      ),
    },
    {
      id: "rule",
      header: "Rule",
      accessorFn: (row) => row.rule ?? "",
      size: 160,
      minSize: 120,
      enableSorting: false,
      meta: { skeleton: () => bar("w-24") },
      cell: ({ row: { original: doc } }) =>
        doc.rule ? (
          <TruncatedText className="text-sm/5 font-medium text-label">{doc.rule}</TruncatedText>
        ) : (
          DASH
        ),
    },
    {
      id: "version",
      header: "Version",
      accessorFn: (row) => row.version,
      size: 120,
      minSize: 100,
      enableSorting: false,
      meta: { skeleton: () => bar("w-6") },
      cell: ({ row: { original: doc } }) => (
        <span className="text-sm/5 font-medium text-label tabular-nums">{doc.version}</span>
      ),
    },
    {
      id: "packages",
      header: "In packages",
      accessorFn: (row) => (row.packages ?? []).map((p) => p.name).join(", "),
      size: 240,
      minSize: 180,
      enableSorting: false,
      meta: { skeleton: () => bar("w-32") },
      cell: ({ row: { original: doc } }) => {
        const names = (doc.packages ?? []).map((p) => p.name).join(", ");
        return names ? (
          <TruncatedText lines={2} className="text-sm/5 font-medium whitespace-normal text-label">
            {names}
          </TruncatedText>
        ) : (
          DASH
        );
      },
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      size: 92,
      minSize: 92,
      enableSorting: false,
      enableResizing: false,
      enableHiding: false,
      meta: {
        disableColumnReorder: true,
        skeleton: () => (
          <span className="flex gap-2">
            <Skeleton aria-hidden className="size-[30px] rounded-full" />
            <Skeleton aria-hidden className="size-[30px] rounded-full" />
          </span>
        ),
      },
      cell: ({ row: { original: doc } }) => {
        const href = esignDocumentEditorHref(doc.uuid);
        return (
          <div className="flex items-center gap-2">
            {doc.editable && canSend ? (
              <GridRowIconButton label={`Edit ${doc.name}`} asChild>
                <ScopedLink href={href}>
                  <IconEdit02 aria-hidden />
                </ScopedLink>
              </GridRowIconButton>
            ) : (
              <GridRowIconButton label={`View ${doc.name}`} asChild>
                <ScopedLink href={href}>
                  <IconEye aria-hidden />
                </ScopedLink>
              </GridRowIconButton>
            )}
            {canSend ? (
              <GridRowIconButton
                label={`Delete ${doc.name}`}
                destructive
                onClick={() => onDelete(doc)}
              >
                <IconTrash01 aria-hidden />
              </GridRowIconButton>
            ) : null}
          </div>
        );
      },
    },
  ];
}
