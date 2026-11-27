"use client";

import { useState, type ReactNode } from "react";

import { useDebouncedValue } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { Command, CommandInput, CommandItem, CommandList } from "@/shared/ui/components/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconCheck, IconPlus } from "@/shared/ui/icons";
import { LabelTag } from "@/shared/ui/labels-chip";

/* The API's limits: more labels or a longer one is a 422. */
const MAX_LABELS = 20;
const MAX_LABEL_LENGTH = 50;

/* The API stores a label trimmed and lower-cased; matching that here keeps a
   typed "Billing" from showing up as a second label next to "billing". */
const normalizeLabel = (text: string) => text.trim().toLowerCase();

const sameLabels = (a: string[], b: string[]) =>
  a.length === b.length && a.every((label) => b.includes(label));

/**
 * Where the suggestions come from — a query hook of the entity that owns the
 * labels (`GET /load-tasks/labels`, `GET /tasks/labels`). Called with the
 * debounced, normalized search and `true` only while the picker is open. Pass a
 * stable hook: it is called on every render, like any hook.
 */
export type LabelSuggestionsHook = (
  search: string,
  enabled: boolean,
) => { data?: string[]; isPending: boolean };

export interface LabelsPickerProps {
  value: string[];
  /** Called once, when the picker closes with a different set. */
  onChange: (labels: string[]) => void;
  useSuggestions: LabelSuggestionsHook;
  /**
   * Draw each label in the list as its `LabelTag` — the coloured chip it wears
   * on the record — instead of plain text. For a surface that shows its labels
   * as tags, so a label looks the same in the picker and on the card.
   */
  tags?: boolean;
  /** The trigger — a button that opens the picker. */
  children: ReactNode;
}

/**
 * Free-form labels, picked from the ones the company already uses or typed in
 * (a new one is created on save — there is no separate "create label"). The
 * choice is a draft until the picker closes, then saved in one go, so ticking
 * three labels is one PATCH, not three racing each other.
 */
export function LabelsPicker({
  value,
  onChange,
  useSuggestions,
  tags = false,
  children,
}: LabelsPickerProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(value);
  const [search, setSearch] = useState("");
  const typed = normalizeLabel(search);
  const debouncedSearch = useDebouncedValue(typed);
  const suggestionsQuery = useSuggestions(debouncedSearch, open);

  const onOpenChange = (next: boolean) => {
    if (next) {
      setDraft(value);
      setSearch("");
    } else if (!sameLabels(draft, value)) {
      onChange(draft);
    }
    setOpen(next);
  };

  const isFull = draft.length >= MAX_LABELS;
  const toggle = (label: string) =>
    setDraft((labels) =>
      labels.includes(label)
        ? labels.filter((l) => l !== label)
        : labels.length < MAX_LABELS
          ? [...labels, label]
          : labels,
    );

  /* The task's own labels first, so unticking one never means scrolling for
     it; then the company's, most used first. */
  const chosen = draft.filter((label) => label.includes(typed));
  /* Narrowed here too: the server's answer for the new search is a debounce away. */
  const suggested = (suggestionsQuery.data ?? []).filter(
    (label) => !draft.includes(label) && label.includes(typed),
  );
  const canCreate = typed !== "" && !draft.includes(typed) && !suggested.includes(typed);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="start" className="w-64 overflow-hidden border-line p-0 shadow-lg">
        <Command shouldFilter={false} className="h-auto">
          <CommandInput
            placeholder="Search or create a label"
            value={search}
            onValueChange={setSearch}
            maxLength={MAX_LABEL_LENGTH}
          />
          <CommandList className="max-h-64 overscroll-contain py-1">
            {canCreate ? (
              <CommandItem
                value={`create:${typed}`}
                disabled={isFull}
                onSelect={() => {
                  toggle(typed);
                  setSearch("");
                }}
                className="cursor-pointer gap-2 px-3 py-2 text-sm"
              >
                <IconPlus className="size-4 shrink-0 text-label-secondary" aria-hidden />
                <span className="truncate">
                  Create <span className="font-medium text-label">“{typed}”</span>
                </span>
              </CommandItem>
            ) : null}
            {[...chosen, ...suggested].map((label) => {
              const isChosen = draft.includes(label);
              return (
                <CommandItem
                  key={label}
                  value={label}
                  disabled={!isChosen && isFull}
                  onSelect={() => toggle(label)}
                  className={cn(
                    "cursor-pointer justify-between gap-2 px-3 py-2 text-sm",
                    isChosen && "font-medium text-label",
                  )}
                >
                  {tags ? (
                    <LabelTag label={label} size="sm" />
                  ) : (
                    <span className="truncate">{label}</span>
                  )}
                  {isChosen ? (
                    <IconCheck className="size-4 shrink-0 text-primary" aria-hidden />
                  ) : null}
                </CommandItem>
              );
            })}
            {suggestionsQuery.isPending && chosen.length === 0 ? (
              <div className="flex justify-center py-3">
                <Spinner className="size-4 text-label-tertiary" />
              </div>
            ) : null}
            {!suggestionsQuery.isPending && !canCreate && chosen.length + suggested.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-label-tertiary">
                No labels yet — type one to create it
              </p>
            ) : null}
          </CommandList>
          {isFull ? (
            <p className="border-t border-line px-3 py-2 text-xs text-label-tertiary">
              {MAX_LABELS} labels at most — untick one to add another.
            </p>
          ) : null}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
