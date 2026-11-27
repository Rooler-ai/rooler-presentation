"use client";

import type { EsignFormRead, EsignTemplateRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { GridRowIconButton, OutlineStatusBadge, TruncatedText } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import {
  IconAlertTriangle,
  IconArrowNarrowUpRight,
  IconEdit02,
  IconRefreshCw,
  IconSend01,
} from "@/shared/ui/icons";

import {
  ESIGN_BLANKS_WARNING,
  esignPositionTypesLabel,
  esignTemplateKindLabel,
} from "../model/labels";
import { isBuiltPackage, templateHasBlanks } from "../model/package-form";

type Row = EsignTemplateRead;

const documentNames = (template: Row) =>
  (template.documents ?? [])
    .map((doc) => (typeof doc.name === "string" ? doc.name : null))
    .filter((name): name is string => Boolean(name));

const DASH = <span className="text-sm text-muted-foreground">—</span>;

/** A grey bar in a line box of the loaded text's height. */
const bar = (line: "h-5" | "h-4", className: string) => (
  <span aria-hidden className={cn("flex w-full items-center", line)}>
    <Skeleton
      className={cn(line === "h-5" ? "h-3.5" : "h-3", "max-w-full rounded-md", className)}
    />
  </span>
);

const text = (value: string) => (
  <TruncatedText className="text-sm/5 font-medium text-label">{value}</TruncatedText>
);

export interface EsignPackageRowActions {
  canSend: boolean;
  onEdit: (template: Row) => void;
  onSync: (template: Row) => void;
  /** The row's send button (Figma 6452:121776). */
  onSend: (template: Row) => void;
  /** The template being synced, so its button spins. */
  syncingUuid: string | null;
}

/**
 * The Packages tab's columns (Figma 6396:106815 — its titles were copied from
 * Submitted, so they follow the data): Package (name over its documents, the
 * orange warning while a document still has [[blanks]]) · Kind · Positions ·
 * Version · Updated, then the round row buttons — Edit for a package built
 * from documents, Send for an active one; Sync and "Edit in Documenso" for an
 * old hand-mapped one.
 */
export function getEsignPackageColumns({
  formsByUuid,
  actions,
}: {
  formsByUuid: ReadonlyMap<string, EsignFormRead>;
  actions: EsignPackageRowActions;
}): ColumnDef<Row>[] {
  return [
    {
      id: "package",
      header: "Package",
      accessorFn: (row) => row.name,
      size: 460,
      minSize: 280,
      enableSorting: false,
      meta: {
        grow: true,
        skeleton: (rowIndex) => (
          <span className="flex w-full flex-col">
            {bar("h-5", rowIndex % 2 ? "w-[35%]" : "w-[45%]")}
            {bar("h-4", rowIndex % 2 ? "w-[80%]" : "w-[65%]")}
          </span>
        ),
      },
      cell: ({ row: { original: template } }) => {
        const built = isBuiltPackage(template);
        const names = documentNames(template);
        const hasBlanks = built && templateHasBlanks(template, formsByUuid);
        return (
          <div className="flex min-w-0 items-end gap-3">
            <div className="flex min-w-0 flex-col">
              <div className="flex min-w-0 items-center gap-1.5">
                <TruncatedText className="text-sm/5 font-medium text-label">
                  {template.name}
                </TruncatedText>
                {built ? null : (
                  <OutlineStatusBadge
                    label="Mapped in Documenso"
                    className="text-label-secondary"
                  />
                )}
                {template.is_active ? null : (
                  <OutlineStatusBadge label="Off" className="text-label-secondary" />
                )}
              </div>
              {names.length ? (
                <TruncatedText className="text-xs/4 font-medium text-label-secondary">
                  {names.join(" · ")}
                </TruncatedText>
              ) : null}
            </div>
            {hasBlanks ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    aria-label={ESIGN_BLANKS_WARNING}
                    className="flex h-5 shrink-0 items-center text-accent-orange"
                  >
                    <IconAlertTriangle className="size-4" aria-hidden />
                  </span>
                </TooltipTrigger>
                <TooltipContent>{ESIGN_BLANKS_WARNING}</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "kind",
      header: "Kind",
      accessorFn: (row) => row.kind,
      size: 150,
      minSize: 120,
      enableSorting: false,
      meta: { skeleton: () => bar("h-5", "w-16") },
      cell: ({ row: { original: template } }) => text(esignTemplateKindLabel(template.kind)),
    },
    {
      id: "positions",
      header: "Positions",
      accessorFn: (row) => (row.position_types ?? []).join(","),
      size: 180,
      minSize: 140,
      enableSorting: false,
      meta: { skeleton: () => bar("h-5", "w-24") },
      cell: ({ row: { original: template } }) =>
        text(esignPositionTypesLabel(template.position_types ?? [])),
    },
    {
      id: "version",
      header: "Version",
      accessorFn: (row) => row.version,
      size: 110,
      minSize: 90,
      enableSorting: false,
      meta: { skeleton: () => bar("h-5", "w-6") },
      cell: ({ row: { original: template } }) => (
        <span className="text-sm/5 font-medium text-label tabular-nums">{template.version}</span>
      ),
    },
    {
      id: "edited_at",
      header: "Updated",
      accessorFn: (row) => row.edited_at ?? "",
      size: 150,
      minSize: 120,
      enableSorting: false,
      meta: { skeleton: () => bar("h-5", "w-20") },
      cell: ({ row: { original: template } }) =>
        template.edited_at ? text(formatDate(template.edited_at)) : DASH,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      size: 132,
      minSize: 132,
      enableSorting: false,
      enableResizing: false,
      enableHiding: false,
      meta: {
        disableColumnReorder: true,
        skeleton: () => <Skeleton aria-hidden className="size-[30px] rounded-full" />,
      },
      cell: ({ row: { original: template } }) => {
        const built = isBuiltPackage(template);
        const syncing = actions.syncingUuid === template.uuid;
        return (
          <div className="flex items-center gap-2">
            {built && actions.canSend ? (
              <GridRowIconButton
                label={`Edit ${template.name}`}
                onClick={() => actions.onEdit(template)}
              >
                <IconEdit02 aria-hidden />
              </GridRowIconButton>
            ) : null}
            {template.is_active && actions.canSend ? (
              <GridRowIconButton
                label={`Send ${template.name}`}
                onClick={() => actions.onSend(template)}
              >
                <IconSend01 aria-hidden />
              </GridRowIconButton>
            ) : null}
            {!built && actions.canSend ? (
              <GridRowIconButton
                label="Sync from Documenso"
                onClick={() => actions.onSync(template)}
                disabled={actions.syncingUuid !== null}
              >
                <IconRefreshCw className={cn(syncing && "animate-spin")} aria-hidden />
              </GridRowIconButton>
            ) : null}
            {!built && template.edit_url ? (
              <GridRowIconButton label="Edit in Documenso" asChild>
                <a href={template.edit_url} target="_blank" rel="noopener noreferrer">
                  <IconArrowNarrowUpRight aria-hidden />
                </a>
              </GridRowIconButton>
            ) : null}
          </div>
        );
      },
    },
  ];
}
