"use client";

import { useId } from "react";
import { RiCalendarLine } from "@remixicon/react";
import { format } from "date-fns";

import type { EventColor } from "../../model/types";
import type { UseEventFormReturn } from "../../hooks/use-event-form";
import { colorOptions } from "../../lib/event-form";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Calendar } from "@/shared/ui/components/calendar";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Textarea } from "@/shared/ui/components/textarea";

interface EventDateFieldProps {
  dense: boolean;
  id: string;
  label: string;
  date: Date;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (date: Date | undefined) => void;
  disabledBefore?: Date;
}

function EventDateField({
  dense,
  id,
  label,
  date,
  open,
  onOpenChange,
  onSelect,
  disabledBefore,
}: EventDateFieldProps) {
  return (
    <div className={dense ? "flex-1 space-y-1" : "flex-1 *:not-first:mt-1.5"}>
      <Label htmlFor={dense ? undefined : id} className={dense ? "text-xs" : undefined}>
        {label}
      </Label>
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>
          <Button
            id={dense ? undefined : id}
            variant={"outline"}
            className={cn(
              dense
                ? "h-8 w-full justify-between px-2 text-xs font-normal"
                : "group bg-background hover:bg-background border-input w-full justify-between px-3 font-normal outline-offset-0 outline-none focus-visible:outline-[3px]",
              !date && "text-muted-foreground",
            )}
          >
            <span className={cn("truncate", !dense && !date && "text-muted-foreground")}>
              {date
                ? format(date, dense ? "MMM d, yyyy" : "PPP")
                : dense
                  ? "Pick date"
                  : "Pick a date"}
            </span>
            {dense ? (
              <RiCalendarLine size={13} className="text-muted-foreground/70 shrink-0 ml-1" />
            ) : (
              <RiCalendarLine
                size={16}
                className="text-muted-foreground/80 shrink-0"
                aria-hidden="true"
              />
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-2" align="start">
          <Calendar
            mode="single"
            selected={date}
            defaultMonth={date}
            disabled={disabledBefore ? { before: disabledBefore } : undefined}
            captionLayout="dropdown"
            onSelect={onSelect}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

interface EventFormFieldsProps {
  form: UseEventFormReturn;
  /** "popover" is the compact EventPopover markup; "dialog" the roomier one — no caller today. */
  variant: "dialog" | "popover";
}

export function EventFormFields({ form, variant }: EventFormFieldsProps) {
  const {
    objectType,
    title,
    setTitle,
    description,
    setDescription,
    startDate,
    endDate,
    startDateOpen,
    setStartDateOpen,
    endDateOpen,
    setEndDateOpen,
    selectStartDate,
    selectEndDate,
    miles,
    setMiles,
    rate,
    setRate,
    color,
    setColor,
    done,
    setDone,
    shipmentId,
    setShipmentId,
    error,
  } = form;
  const dense = variant === "popover";
  const doneCheckboxId = useId();

  const fields = (
    <>
      {/* Title field - show for load and event, optional for draft */}
      {objectType !== "draft" && (
        <div className={dense ? "space-y-1" : "*:not-first:mt-1.5"}>
          <Label htmlFor={dense ? undefined : "title"} className={dense ? "text-xs" : undefined}>
            Title {objectType === "event" && <span className="text-destructive">*</span>}
          </Label>
          <Input
            id={dense ? undefined : "title"}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={objectType === "load"}
            className={dense ? "h-8 text-sm" : undefined}
            placeholder={dense ? "Add title…" : undefined}
          />
        </div>
      )}

      {/* Description field - all types */}
      <div className={dense ? "space-y-1" : "*:not-first:mt-1.5"}>
        <Label
          htmlFor={dense ? undefined : "description"}
          className={dense ? "text-xs" : undefined}
        >
          Description
        </Label>
        <Textarea
          id={dense ? undefined : "description"}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={dense ? 2 : 3}
          className={dense ? "text-sm resize-none" : undefined}
          placeholder={dense ? "Add description…" : undefined}
        />
      </div>

      {/* Rate and Miles fields inline - popover shows them for all types */}
      {(dense || objectType === "load" || objectType === "draft") && (
        <div className={dense ? "flex gap-3" : "flex gap-4"}>
          <div className={dense ? "flex-1 space-y-1" : "flex-1 *:not-first:mt-1.5"}>
            <Label htmlFor={dense ? undefined : "rate"} className={dense ? "text-xs" : undefined}>
              Rate {objectType === "draft" && <span className="text-destructive">*</span>}
            </Label>
            <Input
              id={dense ? undefined : "rate"}
              type="number"
              min="0"
              step="0.01"
              placeholder={dense ? "$0.00" : "Enter rate in dollars"}
              value={rate}
              onChange={(e) => setRate(e.target.value === "" ? "" : Number(e.target.value))}
              className={dense ? "h-8 text-sm" : undefined}
            />
          </div>
          <div className={dense ? "flex-1 space-y-1" : "flex-1 *:not-first:mt-1.5"}>
            <Label htmlFor={dense ? undefined : "miles"} className={dense ? "text-xs" : undefined}>
              Miles {objectType === "draft" && <span className="text-destructive">*</span>}
            </Label>
            <Input
              id={dense ? undefined : "miles"}
              type="number"
              min="0"
              placeholder={dense ? "0 mi" : "Enter distance in miles"}
              value={miles}
              onChange={(e) => setMiles(e.target.value === "" ? "" : Number(e.target.value))}
              className={dense ? "h-8 text-sm" : undefined}
            />
          </div>
        </div>
      )}

      {/* Shipment ID and Done - loads only. They are load metadata (event-item renders
          them as load badges, and "done" recolours the load); events and drafts never
          carry them, so the create popover (always event/draft) does not show them. */}
      {objectType === "load" &&
        (dense ? (
          <div className="flex gap-3 items-end">
            <div className="flex-1 space-y-1">
              <Label className="text-xs">Shipment ID</Label>
              <Input
                value={shipmentId}
                onChange={(e) => setShipmentId(e.target.value)}
                placeholder="Enter shipment ID"
                className="h-8 text-sm"
              />
            </div>
            <div className="flex items-center gap-2 pb-1">
              <Checkbox
                id={doneCheckboxId}
                checked={done}
                onCheckedChange={(checked) => setDone(checked === true)}
              />
              <Label htmlFor={doneCheckboxId} className="text-xs cursor-pointer">
                Done
              </Label>
            </div>
          </div>
        ) : (
          <div className="flex gap-4">
            <div className="flex-1 *:not-first:mt-1.5">
              <Label htmlFor="shipmentId">Shipment ID</Label>
              <Input
                id="shipmentId"
                value={shipmentId}
                onChange={(e) => setShipmentId(e.target.value)}
                placeholder="Enter shipment ID"
              />
            </div>
            <div className="flex-1">
              <div className="relative flex w-full items-start gap-2 rounded-md border border-input p-4 shadow-xs outline-none has-data-[state=checked]:border-primary/50">
                <Checkbox
                  className="order-1 after:absolute after:inset-0"
                  id={doneCheckboxId}
                  checked={done}
                  onCheckedChange={(checked) => setDone(checked === true)}
                />
                <div className="grid grow gap-2">
                  <Label htmlFor={doneCheckboxId}>
                    Done{" "}
                    <span className="font-normal text-muted-foreground text-xs leading-[inherit]">
                      (Mark as checked)
                    </span>
                  </Label>
                </div>
              </div>
            </div>
          </div>
        ))}

      {/* Start / End Date fields - all types */}
      {dense ? (
        <div className="flex gap-3">
          <EventDateField
            dense
            id="start-date"
            label="Start Date"
            date={startDate}
            open={startDateOpen}
            onOpenChange={setStartDateOpen}
            onSelect={selectStartDate}
          />
          <EventDateField
            dense
            id="end-date"
            label="End Date"
            date={endDate}
            open={endDateOpen}
            onOpenChange={setEndDateOpen}
            onSelect={selectEndDate}
            disabledBefore={startDate}
          />
        </div>
      ) : (
        <>
          <div className="flex gap-4">
            <EventDateField
              dense={false}
              id="start-date"
              label="Start Date"
              date={startDate}
              open={startDateOpen}
              onOpenChange={setStartDateOpen}
              onSelect={selectStartDate}
            />
          </div>
          <div className="flex gap-4">
            <EventDateField
              dense={false}
              id="end-date"
              label="End Date"
              date={endDate}
              open={endDateOpen}
              onOpenChange={setEndDateOpen}
              onSelect={selectEndDate}
              disabledBefore={startDate}
            />
          </div>
        </>
      )}

      {/* Color selection - only for draft and event types */}
      {objectType !== "load" &&
        (dense ? (
          <div className="space-y-1.5">
            <Label className="text-xs">Color</Label>
            <RadioGroup
              className="flex gap-1.5"
              value={color}
              onValueChange={(value: EventColor) => setColor(value)}
            >
              {colorOptions.map((opt) => (
                <RadioGroupItem
                  key={opt.value}
                  id={`ep-color-${opt.value}`}
                  value={opt.value}
                  aria-label={opt.label}
                  className={cn("size-5 shadow-none", opt.bgClass, opt.borderClass)}
                />
              ))}
            </RadioGroup>
          </div>
        ) : (
          <fieldset className="space-y-4">
            <legend className="text-foreground text-sm leading-none font-medium">Color</legend>
            <RadioGroup
              className="flex gap-1.5"
              defaultValue={colorOptions[0]?.value}
              value={color}
              onValueChange={(value: EventColor) => setColor(value)}
            >
              {colorOptions.map((colorOption) => (
                <RadioGroupItem
                  key={colorOption.value}
                  id={`color-${colorOption.value}`}
                  value={colorOption.value}
                  aria-label={colorOption.label}
                  className={cn("size-6 shadow-none", colorOption.bgClass, colorOption.borderClass)}
                />
              ))}
            </RadioGroup>
          </fieldset>
        ))}
    </>
  );

  if (dense) {
    return (
      <div className="grid gap-3 px-4 py-3">
        {error && (
          <div className="bg-destructive/15 text-destructive rounded-md px-3 py-2 text-xs">
            {error}
          </div>
        )}
        {fields}
      </div>
    );
  }

  return (
    <>
      {error && (
        <div className="bg-destructive/15 text-destructive rounded-md px-3 py-2 text-sm">
          {error}
        </div>
      )}
      <div className="grid gap-4 py-4">{fields}</div>
    </>
  );
}
