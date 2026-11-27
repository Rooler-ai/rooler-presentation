"use client";

import type { ComponentType, ReactNode, SVGProps } from "react";

import { cn } from "@/shared/lib/cn";
import { IconPlus } from "@/shared/ui/icons";

/** A row action's look inside a {@link FolderCardFileRow}: delete red, download / open blue. */
export const folderCardDeleteActionClass = "text-destructive hover:opacity-70";
export const folderCardDownloadActionClass = "text-accent-blue hover:opacity-70";

/**
 * One folder card of the design-refresh file lists (Figma 211:9246): a 44px
 * grey header — a 42px glyph cell, the name, a blue count chip, an optional
 * "+" — over a white body that holds the files. With `onToggle` the header
 * opens and closes the body (`FolderFilesPanel`); without it the card is
 * always open (`open` defaults to true), e.g. an SOP's attachments.
 */
export function FolderCard({
  icon: Icon,
  title,
  count,
  open = true,
  onToggle,
  onAdd,
  addLabel,
  addDisabled = false,
  addTitle,
  children,
  className,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  /** The chip beside the name; nothing for 0 or none. */
  count?: number;
  open?: boolean;
  /** Makes the header a button that opens / closes the body. */
  onToggle?: () => void;
  /** Shows the "+" on the right. */
  onAdd?: () => void;
  /** The "+" button's accessible name. */
  addLabel?: string;
  addDisabled?: boolean;
  /** Hover text on the "+" (why it is disabled). */
  addTitle?: string;
  /** The body's content: a {@link FolderCardFileList} or a {@link FolderCardEmpty}. */
  children?: ReactNode;
  className?: string;
}) {
  const label = (
    <>
      <span className="flex h-full w-[42px] shrink-0 items-center justify-center border-r border-line bg-surface-card text-label">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 truncate text-sm font-medium text-label">{title}</span>
      {count ? (
        <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-accent-blue text-xs font-semibold text-white">
          {count}
        </span>
      ) : null}
    </>
  );
  const labelClass = "flex h-full min-w-0 flex-1 items-center gap-3 text-left";

  return (
    <div className={className}>
      <div
        className={cn(
          "flex h-11 items-center justify-between overflow-hidden border border-line bg-surface-secondary pr-4",
          open ? "rounded-t-xl" : "rounded-xl",
        )}
      >
        {onToggle ? (
          <button type="button" onClick={onToggle} aria-expanded={open} className={labelClass}>
            {label}
          </button>
        ) : (
          <div className={labelClass}>{label}</div>
        )}
        {onAdd ? (
          <button
            type="button"
            onClick={onAdd}
            aria-label={addLabel}
            title={addTitle}
            disabled={addDisabled}
            className="ml-2 shrink-0 text-label hover:text-label-secondary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <IconPlus className="h-5 w-5" />
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="rounded-b-xl border border-t-0 border-line bg-surface px-3 py-2.5">
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** The files of a {@link FolderCard}, dashed rules between them. */
export function FolderCardFileList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-dashed divide-line">{children}</ul>;
}

/** One file: its name (12px, secondary, truncated) and the actions on the right. */
export function FolderCardFileRow({ name, actions }: { name: ReactNode; actions?: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <span className="min-w-0 truncate text-xs font-medium text-label-secondary">{name}</span>
      {actions ? <span className="flex shrink-0 items-center gap-3">{actions}</span> : null}
    </li>
  );
}

/** A {@link FolderCard} body with no files. */
export function FolderCardEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="flex min-h-[42px] items-center justify-center text-xs font-medium text-label-secondary">
      {children}
    </p>
  );
}
