"use client";

import { useId, useState, useCallback, type ReactNode } from "react";
import { CheckIcon, ChevronDownIcon, Loader2, PlusIcon } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/components/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";

interface ComboboxOption {
  value: string;
  label: string;
  /** Listed but not selectable — a driver with no active contract, a truck someone else holds. */
  disabled?: boolean;
  /** Rendered right after the label (e.g. a driver's contract indicator). */
  badge?: ReactNode;
  /** Small line under the label, usually the reason it is disabled. */
  hint?: string;
}

interface ComboboxSelectorProps {
  value: string | null;
  onChange: (value: string | null) => void;
  options: ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  allowNone?: boolean;
  noneLabel?: string;
  showAddButton?: boolean;
  addButtonLabel?: string;
  onAddClick?: () => void;
  type?:
    | "broker"
    | "driver"
    | "place"
    | "dispatcher"
    | "truck"
    | "trailer"
    | "contact_org"
    | "contact_person";
  onOpen?: (
    type:
      | "broker"
      | "driver"
      | "place"
      | "dispatcher"
      | "truck"
      | "trailer"
      | "contact_org"
      | "contact_person",
  ) => void;
  onSearch?: (query: string) => void;
  onLoadMore?: () => void;
  hasMore?: boolean;
  isLoading?: boolean;
  className?: string;
  disabled?: boolean;
  /** When true, cmdk filters `options` locally (use with static lists and search). */
  enableLocalFilter?: boolean;
  /** Trigger button id (e.g. match `FormLabel htmlFor`). */
  triggerId?: string;
  /** Rendered between the search box and the list — e.g. a tab strip switching what is listed. */
  listHeader?: ReactNode;
}

export function ComboboxSelector({
  value,
  onChange,
  options,
  placeholder = "Select option",
  searchPlaceholder = "Search...",
  emptyMessage = "No option found.",
  allowNone = false,
  noneLabel = "None",
  showAddButton = false,
  addButtonLabel = "Add new",
  onAddClick,
  type,
  onOpen,
  onSearch,
  onLoadMore,
  hasMore = false,
  isLoading = false,
  className,
  disabled = false,
  enableLocalFilter = false,
  triggerId,
  listHeader,
}: ComboboxSelectorProps) {
  const autoId = useId();
  const buttonId = triggerId ?? autoId;
  const [open, setOpen] = useState<boolean>(false);

  const handleListScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      if (!onLoadMore || !hasMore || isLoading) return;
      const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
      if (scrollHeight - scrollTop - clientHeight < 80) {
        onLoadMore();
      }
    },
    [onLoadMore, hasMore, isLoading],
  );

  // The legacy pair `type` + `onOpen` reloads the first page itself; without it
  // the owner hears about an emptied search through `onSearch("")`.
  const reloadsOnOpen = Boolean(type && onOpen);

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (newOpen && type && onOpen) {
      onOpen(type);
    }
    // The search box unmounts with the popover and comes back empty: the
    // owner's term must not outlive it, or the reopened list stays narrowed
    // by a query nobody can see.
    if (!newOpen && !reloadsOnOpen) onSearch?.("");
  };

  const handleSearchChange = (query: string) => {
    if (!onSearch) return;
    if (query) {
      onSearch(query);
    } else if (type && onOpen) {
      // User cleared search - reload initial results
      onOpen(type);
    } else {
      onSearch("");
    }
  };

  const selectedOption = value ? options.find((option) => option.value === value) : null;

  const renderOption = (option: ComboboxOption) => {
    const commandValue = enableLocalFilter ? `${option.label} ${option.value}` : option.value;
    return (
      <CommandItem
        key={option.value}
        value={commandValue}
        disabled={option.disabled}
        onSelect={() => {
          if (option.disabled) return;
          onChange(value === option.value ? null : option.value);
          handleOpenChange(false);
        }}
      >
        <span className="flex min-w-0 flex-col">
          <span className="min-w-0 truncate" title={option.label}>
            {option.label}
          </span>
          {option.hint ? (
            <span className="min-w-0 truncate text-xs text-muted-foreground" title={option.hint}>
              {option.hint}
            </span>
          ) : null}
        </span>
        {option.badge ? (
          <span className="ml-1 flex shrink-0 items-center">{option.badge}</span>
        ) : null}
        {value === option.value && <CheckIcon size={16} className="ml-auto shrink-0" />}
      </CommandItem>
    );
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange} modal>
      <PopoverTrigger asChild>
        <Button
          id={buttonId}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "w-full justify-between border-input bg-background px-3 font-normal outline-offset-0 outline-none hover:bg-background focus-visible:outline-[3px]",
            disabled && "cursor-not-allowed opacity-50",
            className,
          )}
        >
          <span
            className={cn("truncate", !value && "text-muted-foreground")}
            title={selectedOption?.label}
          >
            {selectedOption?.label || placeholder}
          </span>
          <ChevronDownIcon
            size={16}
            className="shrink-0 text-muted-foreground/80"
            aria-hidden="true"
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        // Width tracks the trigger, but never narrower than 220px so options stay
        // readable when the trigger is tight (e.g. the Trip Details six-field row).
        // Height: at most 360px — search box plus about eight rows — and less
        // when the screen leaves less room. Uncapped, a long list (every truck of
        // a fleet) dropped to the bottom of the screen; the rest is a scroll away,
        // and scrolling is what loads the next page anyway.
        className="flex max-h-[min(var(--radix-popover-content-available-height),360px)] w-[var(--radix-popper-anchor-width)] min-w-[220px] flex-col overflow-hidden border-input p-0"
        align="start"
      >
        <Command
          shouldFilter={enableLocalFilter}
          className="flex h-auto max-h-none min-h-0 w-full flex-1 flex-col overflow-hidden"
        >
          <CommandInput
            placeholder={searchPlaceholder}
            {...(enableLocalFilter ? {} : { onValueChange: handleSearchChange })}
          />
          {listHeader}
          <CommandList
            className="max-h-none min-h-0 flex-1 overflow-y-auto overscroll-contain py-0"
            onScroll={handleListScroll}
          >
            <CommandEmpty>{isLoading ? "Loading..." : emptyMessage}</CommandEmpty>
            <CommandGroup>
              {allowNone && (
                <CommandItem
                  value="none"
                  onSelect={() => {
                    onChange(null);
                    handleOpenChange(false);
                  }}
                >
                  <span className="text-muted-foreground">{noneLabel}</span>
                  {value === null && <CheckIcon size={16} className="ml-auto" />}
                </CommandItem>
              )}
              {options.map(renderOption)}
            </CommandGroup>
            {isLoading && options.length > 0 && (
              <div className="flex justify-center py-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            )}
          </CommandList>
          {showAddButton && onAddClick && (
            <div className="border-t border-border bg-background">
              <CommandGroup className="p-0">
                <Button
                  variant="ghost"
                  className="w-full justify-start font-normal rounded-none"
                  onClick={() => {
                    onAddClick();
                    handleOpenChange(false);
                  }}
                >
                  <PlusIcon size={16} className="-ms-2 opacity-60" aria-hidden="true" />
                  {addButtonLabel}
                </Button>
              </CommandGroup>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
