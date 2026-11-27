"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { useDebouncedValue } from "@/shared/hooks";
import { Button } from "@/shared/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/components/command";
import { useEntitySearch, useSeedEntityLabel, type ReferenceOption } from "./use-entity-search";
import { uid } from "../model/rules";
import type { FilterRule, RefConfig } from "../model/types";

interface ReferenceValuePanelProps {
  header: ReactNode;
  field: string;
  refConfig: RefConfig;
  operators: string[];
  label: string;
  rules: FilterRule[];
  onApply: (rules: FilterRule[]) => void;
  onDone: () => void;
}

/**
 * Value editor for a `reference` field: searchable async list of the related
 * entity. The user searches by name; we store the entity uuid. Multi-select
 * (`$in`) mirrors the enum picker; single-select (`$eq`) applies immediately.
 *
 * `Command` runs with `shouldFilter={false}`: narrowing belongs to
 * `searchEntities`, which sends `?search=` to the endpoints that honour it and
 * filters the rest itself (see "Two response shapes" in the filters guide).
 * Letting cmdk filter as well would re-narrow a server result on the label
 * alone and drop rows matched on some other column.
 *
 * The list is paged: scrolling near its end asks for the next page, and a
 * "Show more" row at the bottom does the same for the keyboard (and says a
 * next page exists at all).
 */
export function ReferenceValuePanel({
  header,
  field,
  refConfig,
  operators,
  label,
  rules,
  onApply,
  onDone,
}: ReferenceValuePanelProps) {
  const rule = rules[0];
  const multi = operators.includes("$in");
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query, 250);
  const { options, isLoading, isError, hasMore, isLoadingMore, loadMore } = useEntitySearch(
    refConfig,
    debounced,
  );
  // The same 80px of headroom the entity pickers use: the next page is asked
  // for just before the user reaches the end, so the list never looks finished.
  const onListScroll = useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      if (!hasMore || isLoadingMore) return;
      const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
      if (scrollHeight - scrollTop - clientHeight < 80) loadMore();
    },
    [hasMore, isLoadingMore, loadMore],
  );
  const seed = useSeedEntityLabel(refConfig);

  const selected = new Set(
    Array.isArray(rule?.value) ? rule.value : rule?.value ? [rule.value] : [],
  );

  const toggle = (option: ReferenceOption) => {
    // Cache the picked name so its chip renders instantly, no resolve request.
    seed(option);
    const id = option.value;
    if (multi) {
      const next = new Set(selected);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      const arr = [...next];
      onApply(arr.length ? [{ id: rule?.id ?? uid(), field, op: "$in", value: arr }] : []);
    } else {
      onApply([{ id: rule?.id ?? uid(), field, op: "$eq", value: id }]);
      onDone();
    }
  };

  return (
    <div>
      {header}
      <Command shouldFilter={false}>
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder={`Search ${label.toLowerCase()}…`}
          className="h-9"
        />
        <CommandList onScroll={onListScroll}>
          {isError ? (
            <div className="px-3 py-4 text-center text-xs text-muted-foreground">
              Failed to load options.
            </div>
          ) : isLoading && options.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-muted-foreground">Loading…</div>
          ) : (
            <CommandEmpty>No results.</CommandEmpty>
          )}
          <CommandGroup>
            {options.map((option) => (
              <CommandItem key={option.value} value={option.value} onSelect={() => toggle(option)}>
                <span
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded-sm border",
                    selected.has(option.value)
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input",
                  )}
                >
                  {selected.has(option.value) && <Check className="h-3 w-3" />}
                </span>
                <span className="flex-1 truncate">{option.label}</span>
              </CommandItem>
            ))}
            {isLoadingMore ? (
              <div className="px-3 py-2 text-center text-xs text-muted-foreground">
                Loading more…
              </div>
            ) : hasMore ? (
              <CommandItem
                value="__show_more__"
                onSelect={loadMore}
                className="justify-center text-xs text-muted-foreground"
              >
                Show more
              </CommandItem>
            ) : null}
          </CommandGroup>
        </CommandList>
        {multi && (
          <div className="flex justify-end border-t p-1.5">
            <Button type="button" size="sm" className="h-7" onClick={onDone}>
              Done
            </Button>
          </div>
        )}
      </Command>
    </div>
  );
}
