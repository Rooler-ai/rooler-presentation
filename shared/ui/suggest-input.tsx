"use client";

import { useId, useMemo, useState, type ComponentProps, type KeyboardEvent } from "react";

import { cn } from "@/shared/lib/cn";
import { Input } from "@/shared/ui/components/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/shared/ui/components/popover";

export interface SuggestInputProps extends Omit<
  ComponentProps<typeof Input>,
  "value" | "onChange" | "role"
> {
  value: string;
  onChange: (value: string) => void;
  /** The values already in use, offered under the field; typing narrows them. */
  suggestions: readonly string[];
  /** At most this many are listed at once (the rest are reached by typing). */
  maxVisible?: number;
}

/**
 * A text field that offers the values already in use and still takes a new
 * one — for free-text vocabularies that should not drift into three spellings
 * of the same thing (a position, a category). The list opens on focus, narrows
 * as the person types (contains, any case), and a pick fills the field; what
 * is typed and not picked is kept as typed. ↑ / ↓ move, Enter picks the
 * highlighted row, Esc closes the list without closing the dialog around it.
 */
export function SuggestInput({
  value,
  onChange,
  suggestions,
  maxVisible = 8,
  className,
  onFocus,
  onBlur,
  onKeyDown,
  disabled,
  ...inputProps
}: SuggestInputProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const matches = useMemo(() => {
    const typed = value.trim().toLowerCase();
    const found = typed
      ? suggestions.filter((item) => item.toLowerCase().includes(typed))
      : [...suggestions];
    // The field already holds exactly this value: nothing left to offer.
    if (found.length === 1 && found[0]?.toLowerCase() === typed) return [];
    return found.slice(0, maxVisible);
  }, [suggestions, value, maxVisible]);

  const isOpen = open && !disabled && matches.length > 0;

  const pick = (item: string) => {
    onChange(item);
    setOpen(false);
    setActive(-1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (matches.length === 0) return;
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current + step + matches.length) % matches.length);
      return;
    }
    if (!isOpen) return;
    if (event.key === "Enter" && active >= 0 && matches[active] !== undefined) {
      // Picks the row; without a highlighted row Enter submits the form as usual.
      event.preventDefault();
      pick(matches[active]);
    } else if (event.key === "Escape") {
      // Closes the list only — the dialog around the field stays open.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <Input
          {...inputProps}
          value={value}
          disabled={disabled}
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={isOpen && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          className={className}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={(event) => {
            onFocus?.(event);
            setOpen(true);
          }}
          onBlur={(event) => {
            onBlur?.(event);
            setOpen(false);
            setActive(-1);
          }}
          onKeyDown={handleKeyDown}
        />
      </PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={4}
        // Focus stays in the field: the list is driven from it.
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        // A press on the field itself is not "outside".
        onInteractOutside={(event) => event.preventDefault()}
        className="w-[var(--radix-popover-trigger-width)] min-w-[200px] p-1"
      >
        <ul id={listId} role="listbox" className="flex max-h-64 flex-col overflow-y-auto">
          {matches.map((item, index) => (
            <li
              key={item}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // `mousedown`, not `click`: the field's blur would close the list first.
              onMouseDown={(event) => {
                event.preventDefault();
                pick(item);
              }}
              onMouseEnter={() => setActive(index)}
              className={cn(
                "cursor-pointer rounded-md px-2 py-1.5 text-sm text-label",
                index === active && "bg-surface-secondary",
              )}
            >
              {item}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
