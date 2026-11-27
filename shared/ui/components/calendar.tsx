"use client";

import * as React from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { DayPicker, type DropdownNavProps, type DropdownProps } from "react-day-picker";

import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

/**
 * Radix Select speaks strings; DayPicker's dropdown expects the change event a
 * native `<select>` would have fired. Hand it a minimal synthetic one — the
 * handler only ever reads `target.value`.
 */
const toSelectChangeEvent = (
  value: string,
  onChange: React.ChangeEventHandler<HTMLSelectElement>,
) => onChange({ target: { value } } as React.ChangeEvent<HTMLSelectElement>);

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  components: userComponents,
  hideNavigation,
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  const isDropdown =
    props.captionLayout === "dropdown" ||
    props.captionLayout === "dropdown-months" ||
    props.captionLayout === "dropdown-years";

  /* The month/year selects ARE the navigation, so they take the caption's full
     width and the arrows step aside — otherwise two selects fight for the
     ~144px the `mx-10` arrow gutters leave behind. A caller that wants both can
     still pass `hideNavigation={false}`. */
  const navHidden = hideNavigation ?? isDropdown;

  const defaultClassNames = {
    months: "relative flex flex-col sm:flex-row gap-4",
    month: "w-full",
    month_caption: cn(
      "relative mb-1 flex h-9 items-center justify-center z-20",
      isDropdown ? "mx-0" : "mx-10",
    ),
    caption_label: isDropdown ? "hidden" : "text-sm font-medium",
    dropdowns: "flex w-full items-center gap-2",
    nav: "absolute top-0 flex w-full justify-between z-10",
    button_previous: cn(
      buttonVariants({ variant: "ghost" }),
      "size-8 text-muted-foreground/80 hover:text-foreground p-0",
    ),
    button_next: cn(
      buttonVariants({ variant: "ghost" }),
      "size-8 text-muted-foreground/80 hover:text-foreground p-0",
    ),
    weekday: "size-8 p-0 text-xs font-medium text-muted-foreground/80",
    day_button:
      "relative flex size-8 items-center justify-center whitespace-nowrap rounded-full p-0 text-foreground group-[[data-selected]:not(.range-middle)]:[transition-property:color,background-color,border-radius,box-shadow] group-[[data-selected]:not(.range-middle)]:duration-150 group-data-disabled:pointer-events-none focus-visible:z-10 hover:not-in-data-selected:bg-accent group-data-selected:bg-primary hover:not-in-data-selected:text-foreground group-data-selected:text-primary-foreground group-data-disabled:text-foreground/30 group-data-disabled:line-through group-data-outside:text-foreground/30 group-data-selected:group-data-outside:text-primary-foreground outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px] group-[.range-start:not(.range-end)]:rounded-e-full group-[.range-end:not(.range-start)]:rounded-s-full group-[.range-middle]:rounded-none group-[.range-middle]:group-data-selected:bg-accent group-[.range-middle]:group-data-selected:text-foreground",
    day: "group size-8 px-0 py-px text-sm relative before:absolute before:inset-y-px before:inset-x-0 [&.range-start:not(.range-end):before]:bg-linear-to-r before:from-transparent before:from-50% before:to-accent before:to-50% [&.range-end:not(.range-start):before]:bg-linear-to-l",
    range_start: "range-start",
    range_end: "range-end",
    range_middle: "range-middle",
    today:
      "*:after:pointer-events-none *:after:absolute *:after:bottom-1 *:after:start-1/2 *:after:z-10 *:after:size-[3px] *:after:-translate-x-1/2 *:after:rounded-full *:after:bg-primary [&[data-selected]:not(.range-middle)>*]:after:bg-background [&[data-disabled]>*]:after:bg-foreground/30 *:after:transition-colors",
    outside: "text-muted-foreground data-selected:bg-accent/50 data-selected:text-muted-foreground",
    hidden: "invisible",
    week_number: "size-8 p-0 text-xs font-medium text-muted-foreground/80",
  };

  const mergedClassNames: typeof defaultClassNames = Object.keys(defaultClassNames).reduce(
    (acc, key) => ({
      ...acc,
      [key]: classNames?.[key as keyof typeof classNames]
        ? cn(
            defaultClassNames[key as keyof typeof defaultClassNames],
            classNames[key as keyof typeof classNames],
          )
        : defaultClassNames[key as keyof typeof defaultClassNames],
    }),
    {} as typeof defaultClassNames,
  );

  const defaultComponents = {
    /* One Radix dropdown definition for the whole app. `MonthsDropdown` and
       `YearsDropdown` both render `components.Dropdown` inside DayPicker, so
       this single override covers month AND year. */
    Dropdown: (dropdownProps: DropdownProps) => (
      <Select
        value={String(dropdownProps.value)}
        disabled={dropdownProps.disabled}
        onValueChange={(next) => {
          if (dropdownProps.onChange) toSelectChangeEvent(next, dropdownProps.onChange);
        }}
      >
        <SelectTrigger className="h-8 w-fit font-medium first:grow">
          <SelectValue />
        </SelectTrigger>
        {/* Capped and scrollable: the year list can run a century long. */}
        <SelectContent className="max-h-[min(26rem,var(--radix-select-content-available-height))]">
          {dropdownProps.options?.map((option) => (
            <SelectItem key={option.value} value={String(option.value)} disabled={option.disabled}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ),
    DropdownNav: (navProps: DropdownNavProps) => (
      <div className={cn("flex w-full items-center gap-2", navProps.className)}>
        {navProps.children}
      </div>
    ),
    Chevron: (props: {
      className?: string;
      size?: number;
      disabled?: boolean;
      orientation?: "left" | "right" | "up" | "down";
    }) => {
      if (props.orientation === "left") {
        return <ChevronLeftIcon size={16} {...props} aria-hidden="true" />;
      }
      return <ChevronRightIcon size={16} {...props} aria-hidden="true" />;
    },
  };

  const mergedComponents = {
    ...defaultComponents,
    ...userComponents,
  };

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      hideNavigation={navHidden}
      className={cn("w-fit", className)}
      classNames={mergedClassNames}
      components={mergedComponents}
      {...props}
    />
  );
}

export { Calendar };
