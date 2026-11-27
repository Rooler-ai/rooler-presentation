"use client";

import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { defaultFilter } from "cmdk";

import { cn } from "@/shared/lib/cn";
import type { CompanySelection } from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/shared/ui/components/command";

import {
  clearDraft,
  draftFromSelection,
  draftHas,
  draftIsAll,
  draftToSelection,
  onlyDraft,
  toggleDraft,
  type SelectionDraft,
} from "../lib/draft-selection";
import { ALL_COMPANIES_LABEL, type SelectorCompany } from "../lib/selection-label";
import { CompanyMark } from "./company-selector-trigger";

/** Past this many rows the list gets a search field; under it every row is in view. */
export const SEARCH_THRESHOLD = 6;

/** Rows match on their name only: the uuid is the cmdk value (unique), never a search term. */
const nameFilter = (value: string, search: string, keywords?: string[]): number =>
  defaultFilter(keywords?.length ? keywords.join(" ") : value, search);

const ROW_CLASS = "group h-9 gap-2.5 rounded-[10px] px-2 text-label";

interface CompanySelectorPanelProps {
  companies: SelectorCompany[];
  selection: CompanySelection;
  onApply: (next: CompanySelection) => void;
}

/**
 * The popover body. Draft state lives here, so it starts from the current
 * selection on every open and is simply dropped when the popover closes
 * without Apply (Escape, click outside). The footer sits OUTSIDE the cmdk
 * root: inside it, Enter on Apply would be swallowed by cmdk and select the
 * highlighted row instead.
 */
export function CompanySelectorPanel({ companies, selection, onApply }: CompanySelectorPanelProps) {
  const [draft, setDraft] = useState<SelectionDraft>(() => draftFromSelection(selection));
  const isAll = draftIsAll(draft, companies);

  const only = (uuid: string) => setDraft(onlyDraft(uuid));

  /**
   * "Only" is a button inside a cmdk item. Its click must not bubble into the
   * row's toggle, and Enter / Space must be handled here: cmdk's root turns an
   * un-prevented Enter into a click on the highlighted row.
   */
  const onOnlyClick = (uuid: string) => (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    only(uuid);
  };
  const onOnlyKeyDown = (uuid: string) => (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    only(uuid);
  };

  return (
    <div className="flex flex-col">
      <Command loop filter={nameFilter} className="bg-transparent">
        {companies.length > SEARCH_THRESHOLD ? (
          <CommandInput placeholder="Search companies" aria-label="Search companies" />
        ) : null}
        <CommandList className="max-h-[320px] p-1" aria-label="Companies">
          <CommandItem
            forceMount
            value="__all-companies"
            onSelect={() => setDraft(clearDraft())}
            aria-checked={isAll}
            className={ROW_CLASS}
          >
            <Checkbox checked={isAll} tabIndex={-1} aria-hidden className="pointer-events-none" />
            <CompanyMark company={null} />
            <span className="min-w-0 flex-1 truncate">{ALL_COMPANIES_LABEL}</span>
          </CommandItem>
          <CommandSeparator alwaysRender className="mx-1 my-1" />
          <CommandEmpty className="py-4 text-sm text-label-secondary">
            No companies match
          </CommandEmpty>
          {companies.map((company) => {
            const checked = draftHas(draft, company.uuid);
            return (
              <CommandItem
                key={company.uuid}
                value={company.uuid}
                keywords={[company.name]}
                onSelect={() => setDraft((current) => toggleDraft(current, company.uuid))}
                aria-checked={checked}
                className={ROW_CLASS}
              >
                <Checkbox
                  checked={checked}
                  tabIndex={-1}
                  aria-hidden
                  className="pointer-events-none"
                />
                <CompanyMark company={company} />
                <span className="min-w-0 flex-1 truncate">{company.name}</span>
                <button
                  type="button"
                  onClick={onOnlyClick(company.uuid)}
                  onKeyDown={onOnlyKeyDown(company.uuid)}
                  aria-label={`Only ${company.name}`}
                  className={cn(
                    "shrink-0 rounded-md px-1.5 py-0.5 text-xs font-medium text-label-secondary outline-none",
                    "opacity-0 transition-opacity group-hover:opacity-100 group-data-[selected=true]:opacity-100",
                    "hover:bg-surface-secondary hover:text-label focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50",
                  )}
                >
                  Only
                </button>
              </CommandItem>
            );
          })}
        </CommandList>
      </Command>

      <div className="flex items-center justify-end gap-2 border-t border-line px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(clearDraft())}>
            Clear
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onApply(draftToSelection(draft, companies))}
          >
            Apply
          </Button>
        </div>
      </div>
    </div>
  );
}
