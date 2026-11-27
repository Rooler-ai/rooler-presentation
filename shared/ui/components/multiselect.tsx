"use client";

import * as React from "react";
import { useEffect } from "react";
import { Command as CommandPrimitive, useCommandState } from "cmdk";
import { SearchIcon, XIcon } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { Command, CommandGroup, CommandItem, CommandList } from "@/shared/ui/components/command";
import { Popover, PopoverAnchor, PopoverContent } from "@/shared/ui/components/popover";

export interface Option {
  value: string;
  label: string;
  disable?: boolean;
  /** fixed option that can't be removed. */
  fixed?: boolean;
  /** Group the options by providing key. */
  [key: string]: string | boolean | undefined;
}
interface GroupOption {
  [key: string]: Option[];
}

interface MultipleSelectorProps {
  value?: Option[];
  defaultOptions?: Option[];
  /** manually controlled options */
  options?: Option[];
  placeholder?: string;
  /** Loading component. */
  loadingIndicator?: React.ReactNode;
  /** Empty component. */
  emptyIndicator?: React.ReactNode;
  /** Debounce time for async search. Only work with `onSearch`. */
  delay?: number;
  /**
   * Only work with `onSearch` prop. Trigger search when `onFocus`.
   * For example, when user click on the input, it will trigger the search to get initial options.
   **/
  triggerSearchOnFocus?: boolean;
  /** async search */
  onSearch?: (value: string) => Promise<Option[]>;
  /**
   * sync search. This search will not showing loadingIndicator.
   * The rest props are the same as async search.
   * i.e.: creatable, groupBy, delay.
   **/
  onSearchSync?: (value: string) => Option[];
  onChange?: (options: Option[]) => void;
  /** Limit the maximum number of selected options. */
  maxSelected?: number;
  /** When the number of selected options exceeds the limit, the onMaxSelected will be called. */
  onMaxSelected?: (maxLimit: number) => void;
  /** Hide the placeholder when there are options selected. */
  hidePlaceholderWhenSelected?: boolean;
  disabled?: boolean;
  /** Group the options base on provided key. */
  groupBy?: string;
  className?: string;
  badgeClassName?: string;
  /**
   * First item selected is a default behavior by cmdk. That is why the default is true.
   * This is a workaround solution by add a dummy item.
   *
   * @reference: https://github.com/pacocoursey/cmdk/issues/171
   */
  selectFirstItem?: boolean;
  /** Allow user to create option when there is no option matched. */
  creatable?: boolean;
  /** Props of `Command` */
  commandProps?: React.ComponentPropsWithoutRef<typeof Command>;
  /** Props of `CommandInput` */
  inputProps?: Omit<
    React.ComponentPropsWithoutRef<typeof CommandPrimitive.Input>,
    "value" | "placeholder" | "disabled"
  >;
  /** hide the clear all button. */
  hideClearAllButton?: boolean;
  /**
   * Draw an option row yourself — for adornments the `Option` shape can't carry
   * (its extra keys are strings/booleans), e.g. the driver contract indicator.
   * The row still selects and disables through `Option`; only the body changes.
   */
  renderOption?: (option: Option) => React.ReactNode;
  /** Called when the dropdown list is scrolled near the bottom (infinite scroll). */
  onLoadMore?: () => void;
  /** Whether more pages can be loaded — gates `onLoadMore`. */
  hasMore?: boolean;
  /** Whether the next page is loading — shows a footer indicator and blocks re-fetch. */
  isLoadingMore?: boolean;
  /** Disable dropdown when there are selected items (for single-select behavior) */
  disableDropdownWhenSelected?: boolean;
  /**
   * Render the dropdown in a portal (Radix Popover) anchored to the input, so it
   * overlays above the page and is never clipped by an `overflow` container
   * (e.g. a data-grid cell). Off by default to keep the inline behaviour for
   * existing consumers; opt in for use inside scrollable/clipped containers.
   */
  dropdownPortal?: boolean;
  /**
   * Which side of the field the dropdown opens on. `top` for a field at the
   * bottom of a scrolling panel, where a list opening downward runs past the
   * end and drags the panel along. The portaled dropdown still flips when the
   * chosen side has no room.
   */
  dropdownSide?: "top" | "bottom";
}

export interface MultipleSelectorRef {
  selectedValue: Option[];
  input: HTMLInputElement;
  focus: () => void;
  reset: () => void;
}

/**
 * @deprecated Use `useDebouncedValue` from `@/shared/hooks` instead. Kept as a
 * re-export shim so existing importers keep working; note the shared hook's
 * default delay is 300ms (this call always passed an explicit delay before).
 */
export function useDebounce<T>(value: T, delay?: number): T {
  return useDebouncedValue(value, delay || 500);
}

function transToGroupOption(options: Option[], groupBy?: string) {
  if (options.length === 0) {
    return {};
  }
  if (!groupBy) {
    return {
      "": options,
    };
  }

  const groupOption: GroupOption = {};
  options.forEach((option) => {
    const key = (option[groupBy] as string) || "";
    if (!groupOption[key]) {
      groupOption[key] = [];
    }
    groupOption[key].push(option);
  });
  return groupOption;
}

function removePickedOption(groupOption: GroupOption, picked: Option[]) {
  const cloneOption = JSON.parse(JSON.stringify(groupOption)) as GroupOption;

  for (const [key, value] of Object.entries(cloneOption)) {
    cloneOption[key] = value.filter((val) => !picked.find((p) => p.value === val.value));
  }
  return cloneOption;
}

function isOptionsExist(groupOption: GroupOption, targetOption: Option[]) {
  for (const [, value] of Object.entries(groupOption)) {
    if (value.some((option) => targetOption.find((p) => p.value === option.value))) {
      return true;
    }
  }
  return false;
}

const CommandEmpty = ({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) => {
  const render = useCommandState((state) => state.filtered.count === 0);

  if (!render) return null;

  return (
    <div
      className={cn("px-2 py-4 text-center text-sm", className)}
      cmdk-empty=""
      role="presentation"
      {...props}
    />
  );
};

CommandEmpty.displayName = "CommandEmpty";

const MultipleSelector = ({
  value,
  onChange,
  placeholder,
  defaultOptions: arrayDefaultOptions = [],
  options: arrayOptions,
  delay,
  onSearch,
  onSearchSync,
  loadingIndicator,
  emptyIndicator,
  maxSelected = Number.MAX_SAFE_INTEGER,
  onMaxSelected,
  hidePlaceholderWhenSelected,
  disabled,
  groupBy,
  className,
  badgeClassName,
  selectFirstItem = true,
  creatable = false,
  triggerSearchOnFocus = false,
  commandProps,
  inputProps,
  hideClearAllButton = false,
  disableDropdownWhenSelected = false,
  dropdownPortal = false,
  dropdownSide = "bottom",
  renderOption,
  onLoadMore,
  hasMore = false,
  isLoadingMore = false,
}: MultipleSelectorProps) => {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);
  const [onScrollbar, setOnScrollbar] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null); // Added this

  const [selected, setSelected] = React.useState<Option[]>(value || []);
  const [options, setOptions] = React.useState<GroupOption>(
    transToGroupOption(arrayDefaultOptions, groupBy),
  );
  const [inputValue, setInputValue] = React.useState("");
  const debouncedSearchTerm = useDebouncedValue(inputValue, delay || 500);

  const handleClickOutside = (event: MouseEvent | TouchEvent) => {
    if (
      dropdownRef.current &&
      !dropdownRef.current.contains(event.target as Node) &&
      inputRef.current &&
      !inputRef.current.contains(event.target as Node)
    ) {
      setOpen(false);
      inputRef.current.blur();
    }
  };

  const handleUnselect = React.useCallback(
    (option: Option) => {
      const newOptions = selected.filter((s) => s.value !== option.value);
      setSelected(newOptions);
      onChange?.(newOptions);

      // If disableDropdownWhenSelected and we just removed the last item, reopen dropdown
      if (disableDropdownWhenSelected && newOptions.length === 0) {
        setOpen(true);
        // Focus input after a brief delay to ensure state updates
        setTimeout(() => {
          inputRef.current?.focus();
        }, 0);
      }
    },
    [onChange, selected, disableDropdownWhenSelected],
  );

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const input = inputRef.current;
      if (input) {
        if (e.key === "Delete" || e.key === "Backspace") {
          if (input.value === "" && selected.length > 0) {
            const lastSelectOption = selected[selected.length - 1];
            // If last item is fixed, we should not remove it.
            if (lastSelectOption && !lastSelectOption.fixed) {
              handleUnselect(lastSelectOption);
            }
          }
        }
        // This is not a default behavior of the <input /> field
        if (e.key === "Escape") {
          input.blur();
        }
      }
    },
    [handleUnselect, selected],
  );

  useEffect(() => {
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchend", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchend", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchend", handleClickOutside);
    };
  }, [open]);

  useEffect(() => {
    if (value) {
      setSelected(value);
    }
  }, [value]);

  useEffect(() => {
    /** If `onSearch` is provided, do not trigger options updated. */
    if (!arrayOptions || onSearch) {
      return;
    }
    const newOption = transToGroupOption(arrayOptions || [], groupBy);
    if (JSON.stringify(newOption) !== JSON.stringify(options)) {
      setOptions(newOption);
    }
  }, [arrayDefaultOptions, arrayOptions, groupBy, onSearch, options]);

  useEffect(() => {
    /** sync search */

    const doSearchSync = () => {
      const res = onSearchSync?.(debouncedSearchTerm);
      setOptions(transToGroupOption(res || [], groupBy));
    };

    const exec = async () => {
      if (!onSearchSync || !open) return;

      if (triggerSearchOnFocus) {
        doSearchSync();
      }

      if (debouncedSearchTerm) {
        doSearchSync();
      }
    };

    void exec();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearchTerm, groupBy, open, triggerSearchOnFocus]);

  useEffect(() => {
    /** async search */

    const doSearch = async () => {
      setIsLoading(true);
      const res = await onSearch?.(debouncedSearchTerm);
      setOptions(transToGroupOption(res || [], groupBy));
      setIsLoading(false);
    };

    const exec = async () => {
      if (!onSearch || !open) return;

      if (triggerSearchOnFocus) {
        await doSearch();
      }

      if (debouncedSearchTerm) {
        await doSearch();
      }
    };

    void exec();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearchTerm, groupBy, open, triggerSearchOnFocus]);

  const CreatableItem = () => {
    if (!creatable) return undefined;
    if (
      isOptionsExist(options, [{ value: inputValue, label: inputValue }]) ||
      selected.find((s) => s.value === inputValue)
    ) {
      return undefined;
    }

    const Item = (
      <CommandItem
        value={inputValue}
        className="cursor-pointer"
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onSelect={(value: string) => {
          if (selected.length >= maxSelected) {
            onMaxSelected?.(selected.length);
            return;
          }
          setInputValue("");
          const newOptions = [...selected, { value, label: value }];
          setSelected(newOptions);
          onChange?.(newOptions);

          // Close dropdown if disableDropdownWhenSelected is true
          if (disableDropdownWhenSelected) {
            setOpen(false);
            inputRef.current?.blur();
          }
        }}
      >
        {`Create "${inputValue}"`}
      </CommandItem>
    );

    // For normal creatable
    if (!onSearch && inputValue.length > 0) {
      return Item;
    }

    // For async search creatable. avoid showing creatable item before loading at first.
    if (onSearch && debouncedSearchTerm.length > 0 && !isLoading) {
      return Item;
    }

    return undefined;
  };

  const EmptyItem = React.useCallback(() => {
    if (!emptyIndicator) return undefined;

    // For async search that showing emptyIndicator
    if (onSearch && !creatable && Object.keys(options).length === 0) {
      return (
        <CommandItem value="-" disabled>
          {emptyIndicator}
        </CommandItem>
      );
    }

    return <CommandEmpty>{emptyIndicator}</CommandEmpty>;
  }, [creatable, emptyIndicator, onSearch, options]);

  const selectables = React.useMemo<GroupOption>(
    () => removePickedOption(options, selected),
    [options, selected],
  );

  // Infinite scroll: load the next page when scrolled near the bottom.
  const handleListScroll = React.useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      if (!onLoadMore || !hasMore || isLoadingMore) return;
      const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
      if (scrollHeight - scrollTop - clientHeight < 80) {
        onLoadMore();
      }
    },
    [onLoadMore, hasMore, isLoadingMore],
  );

  /** Avoid Creatable Selector freezing or lagging when paste a long string. */
  const commandFilter = React.useCallback(() => {
    if (commandProps?.filter) {
      return commandProps.filter;
    }

    if (creatable) {
      return (value: string, search: string) => {
        return value.toLowerCase().includes(search.toLowerCase()) ? 1 : -1;
      };
    }
    // Using default filter in `cmdk`. We don&lsquo;t have to provide it.
    return undefined;
  }, [creatable, commandProps?.filter]);

  const triggerNode = (
    <div
      className={cn(
        "border-input focus-within:border-ring focus-within:ring-ring/50 has-aria-invalid:ring-destructive/20 dark:has-aria-invalid:ring-destructive/40 has-aria-invalid:border-destructive relative min-h-[38px] rounded-md border text-sm transition-[color,box-shadow] outline-none focus-within:ring-[3px] has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50",
        {
          "p-1": selected.length !== 0,
          "cursor-text":
            !disabled &&
            selected.length !== 0 &&
            !(disableDropdownWhenSelected && selected.length > 0),
          "cursor-default": disableDropdownWhenSelected && selected.length > 0,
        },
        !hideClearAllButton && "pe-9",
        className,
      )}
      onClick={() => {
        if (disabled) return;
        if (disableDropdownWhenSelected && selected.length > 0) return;
        inputRef?.current?.focus();
      }}
    >
      <div className="flex flex-wrap gap-1">
        {selected.map((option) => {
          return (
            <div
              key={option.value}
              className={cn(
                "animate-fadeIn bg-background text-secondary-foreground hover:bg-background relative inline-flex h-7 cursor-default items-center rounded-md border ps-2 pe-7 pl-2 text-xs font-medium transition-all disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 data-fixed:pe-2",
                badgeClassName,
              )}
              data-fixed={option.fixed}
              data-disabled={disabled || undefined}
            >
              <span className="min-w-0 truncate">{option.label}</span>
              <button
                className="text-muted-foreground/80 hover:text-foreground focus-visible:border-ring focus-visible:ring-ring/50 absolute -inset-y-px -end-px flex size-7 items-center justify-center rounded-e-md border border-transparent p-0 outline-hidden transition-[color,box-shadow] outline-none focus-visible:ring-[3px]"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleUnselect(option);
                  }
                }}
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onClick={() => handleUnselect(option)}
                aria-label="Remove"
              >
                <XIcon size={14} aria-hidden="true" />
              </button>
            </div>
          );
        })}
        {/* Avoid having the "Search" Icon */}
        <CommandPrimitive.Input
          {...inputProps}
          // `size={1}`: a text input's intrinsic width is ~20 characters, and that
          // minimum wins over any flex/grid shrink — in a narrow form column the
          // whole selector overflowed its cell. `flex-1` still grows it to fill.
          size={1}
          ref={inputRef}
          value={inputValue}
          disabled={disabled}
          readOnly={disableDropdownWhenSelected && selected.length > 0}
          onValueChange={(value) => {
            // Prevent value change if disableDropdownWhenSelected and there are selections
            if (disableDropdownWhenSelected && selected.length > 0) return;
            setInputValue(value);
            inputProps?.onValueChange?.(value);
          }}
          onBlur={(event) => {
            if (!onScrollbar) {
              setOpen(false);
              // The term only ever showed the dropdown's own list, so a closed
              // dropdown has nothing to explain it — leaving it behind also sits
              // on top of a float-label. The parent driving the search hears it.
              if (inputValue) {
                setInputValue("");
                inputProps?.onValueChange?.("");
              }
            }
            inputProps?.onBlur?.(event);
          }}
          onFocus={(event) => {
            // Prevent opening dropdown if disableDropdownWhenSelected and there are selections
            if (!(disableDropdownWhenSelected && selected.length > 0)) {
              setOpen(true);
              if (triggerSearchOnFocus) {
                onSearch?.(debouncedSearchTerm);
              }
            }
            inputProps?.onFocus?.(event);
          }}
          placeholder={hidePlaceholderWhenSelected && selected.length !== 0 ? "" : placeholder}
          className={cn(
            "placeholder:text-muted-foreground/70 min-w-0 flex-1 bg-transparent outline-hidden disabled:cursor-not-allowed",
            {
              "w-full": hidePlaceholderWhenSelected,
              "px-3 py-2": selected.length === 0,
              // With chips above, the input takes a row of its own (`basis-full`
              // breaks the wrap) — the placeholder never trails the last chip.
              "mt-1 ml-1 basis-full": selected.length !== 0,
            },
            disableDropdownWhenSelected && selected.length > 0 && "cursor-default",
            inputProps?.className,
          )}
        />
        <button
          type="button"
          onClick={() => {
            setSelected(selected.filter((s) => s.fixed));
            onChange?.(selected.filter((s) => s.fixed));
          }}
          className={cn(
            "text-muted-foreground/80 hover:text-foreground focus-visible:border-ring focus-visible:ring-ring/50 absolute end-0 top-0 flex size-9 items-center justify-center rounded-md border border-transparent transition-[color,box-shadow] outline-none focus-visible:ring-[3px]",
            (hideClearAllButton ||
              disabled ||
              selected.length < 1 ||
              selected.filter((s) => s.fixed).length === selected.length) &&
              "hidden",
          )}
          aria-label="Clear all"
        >
          <XIcon size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  const commandListNode = (
    <CommandList
      className="bg-popover text-popover-foreground shadow-lg outline-hidden"
      onScroll={handleListScroll}
      onMouseLeave={() => {
        setOnScrollbar(false);
      }}
      onMouseEnter={() => {
        setOnScrollbar(true);
      }}
      onMouseUp={() => {
        inputRef?.current?.focus();
      }}
    >
      {isLoading ? (
        <>{loadingIndicator}</>
      ) : (
        <>
          {EmptyItem()}
          {CreatableItem()}
          {!selectFirstItem && <CommandItem value="-" className="hidden" />}
          {Object.entries(selectables).map(([key, dropdowns]) => (
            <CommandGroup key={key} heading={key}>
              <>
                {dropdowns.map((option) => {
                  return (
                    <CommandItem
                      key={option.value}
                      value={option.value}
                      // cmdk filters by `value`; our value is an opaque id (e.g. a
                      // user uuid), so feed the human label in as a keyword or
                      // typing to search matches nothing.
                      keywords={[option.label]}
                      disabled={option.disable}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onSelect={() => {
                        if (selected.length >= maxSelected) {
                          onMaxSelected?.(selected.length);
                          return;
                        }
                        setInputValue("");
                        const newOptions = [...selected, option];
                        setSelected(newOptions);
                        onChange?.(newOptions);

                        // Close dropdown if disableDropdownWhenSelected is true
                        if (disableDropdownWhenSelected) {
                          setOpen(false);
                          inputRef.current?.blur();
                        }
                      }}
                      className={cn(
                        "cursor-pointer",
                        option.disable && "pointer-events-none cursor-not-allowed opacity-50",
                      )}
                    >
                      {renderOption ? renderOption(option) : option.label}
                    </CommandItem>
                  );
                })}
              </>
            </CommandGroup>
          ))}
          {isLoadingMore && (
            <div className="py-2 text-center text-sm text-muted-foreground">Loading…</div>
          )}
        </>
      )}
    </CommandList>
  );

  const inlineDropdownNode = (
    <div className="relative">
      <div
        className={cn(
          "border-input absolute left-0 z-50 w-full overflow-hidden rounded-md border bg-popover",
          dropdownSide === "top" ? "bottom-1" : "top-1",
          !open && "hidden",
        )}
        data-state={open ? "open" : "closed"}
      >
        {open && commandListNode}
      </div>
    </div>
  );

  return (
    <Command
      ref={dropdownRef}
      {...commandProps}
      onKeyDown={(e) => {
        handleKeyDown(e);
        commandProps?.onKeyDown?.(e);
      }}
      className={cn("h-auto overflow-visible bg-transparent", commandProps?.className)}
      shouldFilter={
        commandProps?.shouldFilter !== undefined ? commandProps.shouldFilter : !onSearch
      } // When onSearch is provided, we don&lsquo;t want to filter the options. You can still override it.
      filter={commandFilter()}
    >
      {dropdownPortal ? (
        // Portaled dropdown — overlays above the page and is never clipped by an
        // `overflow` container (e.g. a data-grid cell). Focus stays in the input.
        // `modal` makes the Popover own its scroll layer, so the list wheel-scrolls
        // even when the selector lives inside a modal Dialog (whose
        // react-remove-scroll would otherwise block scrolling in the portal).
        <Popover open={open} onOpenChange={setOpen} modal>
          <PopoverAnchor asChild>{triggerNode}</PopoverAnchor>
          <PopoverContent
            align="start"
            side={dropdownSide}
            sideOffset={4}
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onInteractOutside={(e) => {
              // Keep the dropdown open when the click lands on the input/anchor.
              if (
                inputRef.current &&
                e.target instanceof Node &&
                inputRef.current.contains(e.target)
              ) {
                e.preventDefault();
              }
            }}
            // As wide as the field, but never narrower than 320px: a row carries a
            // label and a hint, and a narrow form column would fold them past use.
            className="flex max-h-[var(--radix-popover-content-available-height)] w-[max(var(--radix-popover-trigger-width),320px)] flex-col overflow-hidden border-input p-0"
          >
            {/* A search row at the top of the list, as the single-select dropdown
                has. It edits the SAME term as the field's own input (cmdk allows
                one Command.Input, and that one lives in the field), so typing in
                either place narrows the list the same way. */}
            <div className="flex items-center gap-2 border-b border-input px-3">
              <SearchIcon className="size-4 shrink-0 text-muted-foreground/70" aria-hidden />
              <input
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  inputProps?.onValueChange?.(e.target.value);
                }}
                onKeyDown={(e) => {
                  // Arrow keys / Enter belong to the list; the field's input is
                  // what cmdk listens to, so hand them over.
                  if (["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(e.key)) {
                    inputRef.current?.focus();
                  }
                }}
                placeholder="Search..."
                aria-label="Search options"
                className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
              />
            </div>
            {commandListNode}
          </PopoverContent>
        </Popover>
      ) : (
        <>
          {/* A zero-height anchor on the chosen side of the field: the list
              hangs below it, or (`top`) rises from it, without moving the
              field itself. */}
          {dropdownSide === "top" ? inlineDropdownNode : null}
          {triggerNode}
          {dropdownSide === "bottom" ? inlineDropdownNode : null}
        </>
      )}
    </Command>
  );
};

MultipleSelector.displayName = "MultipleSelector";
export default MultipleSelector;
