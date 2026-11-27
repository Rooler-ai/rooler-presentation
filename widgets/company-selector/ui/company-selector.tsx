"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { useMe } from "@/entities/user";
import {
  registerCompanyPicker,
  selectionEquals,
  useCompanySelection,
  useSetCompanySelection,
  type CompanySelection,
} from "@/shared/tenancy";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import { sidebarSelectionLabel, summarizeSelection } from "../lib/selection-label";
import { CompanySelectorPanel } from "./company-selector-panel";
import {
  CompanyMark,
  RailCompanyTrigger,
  SelectionMarks,
  SidebarCompanyStatic,
  SidebarCompanyTrigger,
  ToolbarCompanyTrigger,
} from "./company-selector-trigger";

export interface CompanySelectorProps {
  /**
   * `sidebar`: the 54px row under the wordmark; `rail`: the marks alone in the
   * collapsed rail; `toolbar`: a 32px pill for a page's own header (analytics),
   * the same selection — nothing to show for a one-company organization.
   */
  variant: "sidebar" | "rail" | "toolbar";
  /** What stands for "all companies" — the organization's own mark. */
  allMark?: ReactNode;
  /** Above the list — the organization the companies belong to, and its switcher. */
  header?: ReactNode;
}

/**
 * The company selection — a global filter of every page, in the sidebar
 * under the wordmark (Figma 6072:93415): one company reads as its logo and
 * name, several as their stacked logos and `2 of 4 companies`, every company
 * as the organization's mark and `All companies`. Reads the sanitized
 * selection from the URL and writes it back through `useSetCompanySelection()`:
 * no store, no token refresh, no cache clear — scoped queries re-key on the
 * scope key. A one-company organization gets a plain row. Mounts under
 * `/[org]` only.
 */
export function CompanySelector({ variant, allMark, header }: CompanySelectorProps) {
  const { companies } = useMe();
  const selection = useCompanySelection();
  const setSelection = useSetCompanySelection();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const multi = companies.length > 1;

  // The shared error toast's "Choose company" action opens this popover
  // (`openCompanyPicker`); a one-company org registers nothing — the 422 that
  // needs the action cannot occur there.
  useEffect(() => {
    if (!multi) return;
    return registerCompanyPicker(() => setOpen(true));
  }, [multi]);

  const apply = useCallback(
    (next: CompanySelection) => {
      setOpen(false);
      // Same scope → no navigation: `router.replace` would still cost an RSC round-trip.
      if (!selectionEquals(next, selection)) setSelection(next);
    },
    [selection, setSelection],
  );

  // Nothing to show before the context is known (the shell gates on it anyway).
  if (companies.length === 0) return null;

  const first = companies[0];
  if (!multi && first) {
    if (variant === "toolbar") return null;
    if (variant === "rail") {
      return (
        <span className="flex size-11 items-center justify-center" title={first.name}>
          <CompanyMark company={first} className="size-7 rounded-[8px] border border-line" />
        </span>
      );
    }
    return <SidebarCompanyStatic company={first} />;
  }

  const summary = summarizeSelection(selection, companies);
  const label = sidebarSelectionLabel(summary, companies.length);
  const marks = <SelectionMarks rows={summary.rows} allMark={allMark} />;
  // Several companies: the row says how many, the tooltip which.
  const names = summary.rows.length > 1 ? summary.rows.map((c) => c.name).join(", ") : null;

  const trigger =
    variant === "rail" ? (
      <RailCompanyTrigger marks={marks} aria-label={`Select companies: ${label}`} />
    ) : variant === "toolbar" ? (
      <ToolbarCompanyTrigger
        label={label}
        lead={summary.lead}
        aria-label={`Select companies: ${label}`}
      />
    ) : (
      <SidebarCompanyTrigger
        label={label}
        marks={marks}
        aria-label={`Select companies: ${label}`}
      />
    );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {names || variant !== "sidebar" ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent
            side={variant === "toolbar" ? "bottom" : "right"}
            className="max-w-[260px]"
          >
            {/* A page toolbar's pill repeats the sidebar's picker; say so, or it reads as a second filter. */}
            {variant === "toolbar"
              ? `${names ?? label}. The same selection as the menu's — it changes the companies for every page.`
              : (names ?? label)}
          </TooltipContent>
        </Tooltip>
      ) : (
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      )}
      <PopoverContent
        align={variant === "toolbar" ? "end" : "start"}
        side={variant === "rail" ? "right" : "bottom"}
        sideOffset={variant === "rail" ? 8 : 4}
        className="w-[300px] overflow-hidden rounded-[14px] border-line bg-surface p-0 shadow-lg"
        // Radix would focus the first tabbable — a row's hidden "Only" button when
        // there is no search field. The search input, else the cmdk root (focusable,
        // owns the arrow keys), is where the keyboard should land.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          panelRef.current?.querySelector<HTMLElement>("[cmdk-input], [cmdk-root]")?.focus();
        }}
      >
        <div ref={panelRef}>
          {header}
          <CompanySelectorPanel companies={companies} selection={selection} onApply={apply} />
        </div>
      </PopoverContent>
    </Popover>
  );
}
