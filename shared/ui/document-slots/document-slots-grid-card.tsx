"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { DocumentSlotTile } from "./document-slot-tile";

export interface DocumentSlotGridItem<K extends string | number = string> {
  key: K;
  title: string;
  subline: string;
  onFile: boolean;
}

export interface DocumentSlotsGridCardProps<K extends string | number = string> {
  /** The card's heading — "Driver qualification file", "This truck". */
  title: string;
  /** The line under it — "13 of 16 on file", or why there is nothing to show. Omitted → the heading alone (the claim's Documents, Figma 5847:90497). */
  summary?: string;
  isLoading: boolean;
  slots: readonly DocumentSlotGridItem<K>[];
  onOpen: (key: K) => void;
  /** Registers each tile, so focus returns to it when its modal closes (`useDocumentSlotPicker().refFor`). */
  refFor?: (key: K) => (node: HTMLButtonElement | null) => void;
  /** Skeleton tiles while loading. */
  skeletonCount?: number;
  /**
   * Keep the heading for screen readers only — the card sits under a tab or a
   * title that already names it (the asset page's Documents tab).
   */
  hideTitle?: boolean;
  className?: string;
  /** The slot modal, rendered inside the card. */
  children?: ReactNode;
}

/**
 * A document-slot grid card (Figma 5531:78494): the heading over its summary
 * line, then one tile per slot in the caller's order, 8px apart — three
 * columns once the card is wide enough (Figma 5538:79658), two, then one. One
 * white block, 12px padding and gaps. A tile opens its slot's modal (the
 * caller's, passed as children). Data comes in by props — the candidate's DQ
 * file and the truck's binder documents both render here.
 */
export function DocumentSlotsGridCard<K extends string | number = string>({
  title,
  summary,
  isLoading,
  slots,
  onOpen,
  refFor,
  skeletonCount = 6,
  hideTitle = false,
  className,
  children,
}: DocumentSlotsGridCardProps<K>) {
  return (
    <section className={cn("@container flex flex-col gap-3 bg-surface p-3", className)}>
      <div className={cn("flex flex-col font-medium", hideTitle && "sr-only")}>
        <h2 className="text-lg/6.5 text-label">{title}</h2>
        {summary === undefined ? null : isLoading ? (
          <Skeleton className="mt-1 h-4 w-32" />
        ) : (
          <p className="text-sm/5 text-label-tertiary">{summary}</p>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-2 @md:grid-cols-2 @2xl:grid-cols-3">
          {Array.from({ length: skeletonCount }, (_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : slots.length > 0 ? (
        <ul aria-label={title} className="grid grid-cols-1 gap-2 @md:grid-cols-2 @2xl:grid-cols-3">
          {slots.map((slot) => (
            <li key={slot.key} className="min-w-0">
              <DocumentSlotTile
                title={slot.title}
                subline={slot.subline}
                onFile={slot.onFile}
                onOpen={() => onOpen(slot.key)}
                ref={refFor?.(slot.key)}
              />
            </li>
          ))}
        </ul>
      ) : null}

      {children}
    </section>
  );
}
