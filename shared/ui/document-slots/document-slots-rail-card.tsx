"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconFile06 } from "@/shared/ui/icons";

import { DetailSideCard } from "../detail-side-card";
import type { DocumentSlotPill } from "./document-slot-status";
import { DocumentSlotStatusPill } from "./document-slot-status-pill";

export interface DocumentSlotRailItem<K extends string | number = string> {
  key: K;
  /** The slot's short name. */
  label: string;
  pill: DocumentSlotPill;
}

export interface DocumentSlotsRailCardProps<K extends string | number = string> {
  title?: string;
  isLoading: boolean;
  isError: boolean;
  rows: readonly DocumentSlotRailItem<K>[];
  onOpen: (key: K) => void;
  /** Registers each row, so focus returns to it when its modal closes (`useDocumentSlotPicker().refFor`). */
  refFor?: (key: K) => (node: HTMLButtonElement | null) => void;
  errorText?: string;
  emptyText: string;
  className?: string;
  /** The slot modal, rendered inside the card. */
  children?: ReactNode;
}

const NOTE_CLASS =
  "rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-label-tertiary";

/**
 * A detail rail's "Documents" checklist (Figma 5343:94890): one 16px-radius
 * frame of divided rows — a 38px round file glyph, the slot's short name and
 * its pill (Uploaded / Pending, Expiring / Expired). A row opens the caller's
 * slot modal (passed as children). Data comes in by props.
 */
export function DocumentSlotsRailCard<K extends string | number = string>({
  title = "Documents",
  isLoading,
  isError,
  rows,
  onOpen,
  refFor,
  errorText = "Could not load the documents.",
  emptyText,
  className,
  children,
}: DocumentSlotsRailCardProps<K>) {
  return (
    <DetailSideCard title={title} divider={false} className={cn("gap-2", className)}>
      {isLoading ? (
        <div className="flex flex-col gap-1">
          <Skeleton className="h-15.5 w-full rounded-2xl" />
          <Skeleton className="h-15.5 w-full rounded-2xl" />
          <Skeleton className="h-15.5 w-full rounded-2xl" />
        </div>
      ) : isError ? (
        <p className={NOTE_CLASS}>{errorText}</p>
      ) : rows.length === 0 ? (
        <p className={NOTE_CLASS}>{emptyText}</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {rows.map(({ key, label, pill }) => (
            <li key={key}>
              {/* Named by its content — "CDL Front Uploaded" — so the status is read with the row. */}
              <button
                type="button"
                aria-haspopup="dialog"
                ref={refFor?.(key)}
                onClick={() => onOpen(key)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="flex size-9.5 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-primary">
                    <IconFile06 className="size-5" aria-hidden="true" />
                  </span>
                  <span className="truncate text-sm/4.5 font-semibold text-label" title={label}>
                    {label}
                  </span>
                </span>
                <DocumentSlotStatusPill pill={pill} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {children}
    </DetailSideCard>
  );
}
