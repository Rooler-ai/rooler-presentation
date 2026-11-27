"use client";

import type { ReactNode } from "react";

import { openDocumentFile } from "@/entities/document-slots";
import { httpStatusOf } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { NotInSelectionFallback, ScopedLink, showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { KanbanCardDialogSpinner } from "@/shared/ui/kanban-card-dialog";

import { ticketHref } from "../lib/license-hold-format";

export const linkClass =
  "text-primary underline [text-underline-position:from-font] hover:opacity-80";

export const muted = <span className="text-label-tertiary">—</span>;

export function Value({ children }: { children: ReactNode }) {
  return <span className="min-w-0 truncate text-right">{children}</span>;
}

/** Opens one of the driver's stored files (the signed notice, the letter, the proof) in a new tab. */
export function DriverFileLink({
  driverUuid,
  fileUuid,
  label,
}: {
  driverUuid: string | undefined;
  fileUuid: string | null | undefined;
  label: string;
}) {
  if (!fileUuid || !driverUuid) return muted;
  return (
    <button
      type="button"
      className={cn("cursor-pointer truncate", linkClass)}
      onClick={() =>
        void openDocumentFile({ type: "driver", uuid: driverUuid }, fileUuid, "view").catch(
          (error: unknown) => showApiErrorToast(error, "Couldn't open the file"),
        )
      }
    >
      {label}
    </button>
  );
}

/** A ticket's page (`/safety/tickets/<uuid>`). */
export function TicketLink({ citationUuid, label }: { citationUuid: string; label: string }) {
  return (
    <ScopedLink
      href={ticketHref(citationUuid)}
      className={cn("min-w-0 truncate", linkClass)}
      onClick={(event) => event.stopPropagation()}
    >
      {label}
    </ScopedLink>
  );
}

/** A flag line in the record's text block (hold, late, relay alert). */
export function FlagLine({
  tone,
  children,
}: {
  tone: "red" | "orange" | "blue";
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "text-sm/5 font-medium",
        tone === "red" && "text-accent-red",
        tone === "orange" && "text-accent-orange",
        tone === "blue" && "text-accent-blue",
      )}
    >
      {children}
    </p>
  );
}

/** The dialog body while the record loads or after it failed. */
export function RecordLoadState({
  isError,
  error,
  onRetry,
  noun,
}: {
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  noun: string;
}) {
  if (!isError) return <KanbanCardDialogSpinner />;
  if (httpStatusOf(error) === 404) {
    return (
      <NotInSelectionFallback
        title={`This ${noun} wasn't found in the selected companies`}
        onRetry={onRetry}
      />
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-sm/5 text-label-secondary">
      <p>This {noun} couldn&apos;t be loaded.</p>
      <Button type="button" variant="outline" className="h-9 rounded-[10px]" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
