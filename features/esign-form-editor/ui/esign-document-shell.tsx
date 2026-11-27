"use client";

import type { ReactNode } from "react";

import { IconArrowNarrowLeft } from "@/shared/ui/icons";
import { ScopedLink } from "@/shared/ui";

/**
 * Edge to edge: the shell pads every page, a record page cancels it (as the
 * E-sign chrome does). The secondary background shows through the 4px under
 * the header's rule (the page header standard, docs/guides/detail-view-standard.md).
 */
const shellClassName =
  "-mx-4 -my-4 flex min-h-0 flex-1 flex-col bg-surface-secondary md:-mx-6 lg:-mx-8 lg:-my-6";

const backClassName =
  "flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-label outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export interface EsignDocumentShellProps {
  /** `/esign/settings?view=documents`. */
  backHref: string;
  /** Replaces the back link's navigation (the editor asks before dropping unsaved edits). */
  onBack?: () => void;
  /** The title, or the editable name strip. */
  heading: ReactNode;
  /** Right side of the header bar (badges, Save). */
  actions?: ReactNode;
  children: ReactNode;
}

/** A document page under Settings: the 54px header bar with the back link and its rule, 4px, then the body. */
export function EsignDocumentShell({
  backHref,
  onBack,
  heading,
  actions,
  children,
}: EsignDocumentShellProps) {
  return (
    <div className={shellClassName}>
      <header className="flex min-h-[54px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to documents"
              className={backClassName}
            >
              <IconArrowNarrowLeft className="size-6" aria-hidden />
            </button>
          ) : (
            <ScopedLink href={backHref} aria-label="Back to documents" className={backClassName}>
              <IconArrowNarrowLeft className="size-6" aria-hidden />
            </ScopedLink>
          )}
          <div className="min-w-0 flex-1">{heading}</div>
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </header>
      <div className="mt-1 flex min-h-0 flex-1 flex-col bg-surface">{children}</div>
    </div>
  );
}

/** The document's title in the header bar (pdf / irs pages, a read-only typed one): the standard's 20px/32. */
export function EsignDocumentTitle({ children }: { children: ReactNode }) {
  return <h2 className="truncate text-xl/8 font-medium text-label">{children}</h2>;
}
