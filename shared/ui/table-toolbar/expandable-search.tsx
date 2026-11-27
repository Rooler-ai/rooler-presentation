"use client";

import * as React from "react";
import { Search } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { useDebouncedValue } from "@/shared/hooks";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";

export interface ExpandableSearchProps {
  /** Committed search value — seeds the input on mount. */
  value: string;
  /** Called with the debounced value once the user stops typing. */
  onChange: (value: string) => void;
  placeholder?: string;
  /** Debounce delay before `onChange` fires. */
  debounceMs?: number;
  /**
   * Keep the desktop input permanently expanded instead of collapsing to an icon
   * (the design-refresh `bar` toolbar shows a full-width search box). Mobile still
   * uses the popover — there is no room for an inline field.
   */
  alwaysOpen?: boolean;
  className?: string;
}

/**
 * Toolbar search affordance. Desktop (≥md): collapsed to an icon that expands
 * into an inline input, auto-collapsing on blur while empty. Mobile (<md): the
 * icon opens a popover below the toolbar holding the input — closed on outside
 * click / Escape. Either way the visible input is debounced internally and the
 * typed value is preserved across open/close, so callers pass a plain
 * `value`/`onChange` pair and drive their query straight from that state.
 */
export function ExpandableSearch({
  value,
  onChange,
  placeholder = "Search…",
  debounceMs = 300,
  alwaysOpen = false,
  className,
}: ExpandableSearchProps) {
  const isMobile = useIsMobile();
  const [draft, setDraft] = React.useState(value);
  const [expanded, setExpanded] = React.useState(value.length > 0);
  const open = alwaysOpen || expanded;
  const inputRef = React.useRef<HTMLInputElement>(null);

  const debounced = useDebouncedValue(draft, debounceMs);

  // Keep `onChange` in a ref so the emit effect depends only on the debounced
  // value (a new callback identity from the parent must not re-fire it).
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  React.useEffect(() => {
    onChangeRef.current(debounced);
  }, [debounced]);

  // Desktop only: focus when the inline input expands. Keyed off `expanded`, not `open`,
  // so an `alwaysOpen` search doesn't steal focus the moment the table mounts.
  React.useEffect(() => {
    if (!isMobile && expanded) inputRef.current?.focus();
  }, [isMobile, expanded]);

  const triggerButton = (props?: React.ComponentProps<typeof Button>) => (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className={cn("h-8 w-8", className)}
      aria-label="Search"
      {...props}
    >
      <Search className="h-4 w-4" />
    </Button>
  );

  const inputField = (wrapperClassName?: string, onBlur?: () => void) => (
    <div className={cn("relative", wrapperClassName)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={inputRef}
        placeholder={placeholder}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={onBlur}
        className="h-8 pl-8 text-sm"
      />
    </div>
  );

  // Mobile: the icon opens a popover below the toolbar with the input inside.
  if (isMobile) {
    return (
      <Popover>
        <PopoverTrigger asChild>{triggerButton()}</PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-[min(20rem,calc(100vw-2rem))] p-2"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
        >
          {inputField("w-full")}
        </PopoverContent>
      </Popover>
    );
  }

  // Desktop: an icon-sized field that animates its width open into an inline
  // input. Collapsed it's a 32×32 box showing just the centred icon; focusing
  // it (click or Tab) expands to `w-56`, and it collapses again on blur while
  // empty. The focus ring lives on the container so it isn't clipped by the
  // width transition.
  return (
    <div
      className={cn(
        // Collapsed state mirrors a `Button variant="outline" size="icon"`.
        "group relative flex h-8 shrink-0 items-center rounded-md border border-input bg-background shadow-xs",
        "transition-[width] duration-200 ease-out",
        "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
        open ? "w-56" : "w-8 cursor-pointer hover:bg-accent hover:text-accent-foreground",
        className,
      )}
    >
      <Search
        className={cn(
          "pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2",
          open ? "text-muted-foreground" : "text-foreground group-hover:text-accent-foreground",
        )}
      />
      <input
        ref={inputRef}
        value={draft}
        placeholder={placeholder}
        aria-label="Search"
        onChange={(e) => setDraft(e.target.value)}
        onFocus={() => setExpanded(true)}
        onBlur={() => {
          if (!draft) setExpanded(false);
        }}
        className="h-full w-full bg-transparent pr-2 pl-8 text-sm outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
}
