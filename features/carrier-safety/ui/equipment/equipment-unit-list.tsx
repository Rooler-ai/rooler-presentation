"use client";

import { useMemo, useState } from "react";

import type { CarrierUnit } from "@/shared/api/generated/models";
import { SearchField } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconChevronDown } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { formatCount, formatDate } from "../../lib";
import {
  filterUnits,
  primaryPlate,
  UNIT_CATEGORY_LABEL,
  unitKey,
  unitTitle,
  type UnitCategoryFilter,
} from "./equipment-format";
import { EquipmentUnitDetail } from "./equipment-unit-detail";

const PAGE_SIZE = 25;

const CATEGORY_OPTIONS: { value: UnitCategoryFilter; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "power_unit", label: "Power units" },
  { value: "trailer", label: "Trailers" },
  { value: "other", label: "Other" },
];

export interface EquipmentUnitListProps {
  dotNumber: string;
  units: CarrierUnit[];
}

/** §9 unit list — one card per VIN (else plate), filtered locally, expanding into the unit detail. */
export function EquipmentUnitList({ dotNumber, units }: EquipmentUnitListProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<UnitCategoryFilter>("all");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const filtered = useMemo(
    () => filterUnits(units, { search, category }),
    [units, search, category],
  );
  const shown = filtered.slice(0, visible);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          value={search}
          onChange={(value) => {
            setSearch(value);
            setVisible(PAGE_SIZE);
          }}
          placeholder="Search VIN, plate, make, model…"
          aria-label="Search vehicles"
          className="min-w-[200px] flex-1"
        />
        <Select
          value={category}
          onValueChange={(value) => {
            setCategory(value as UnitCategoryFilter);
            setVisible(PAGE_SIZE);
          }}
        >
          <SelectTrigger
            className="h-9 w-[150px] rounded-[10px] border-line bg-surface shadow-none"
            aria-label="Vehicle type"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORY_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-label-tertiary">
          {formatCount(filtered.length)} of {formatCount(units.length)} vehicles
        </span>
      </div>

      {units.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface px-4 py-8 text-center text-sm text-label-secondary">
          No vehicles on this carrier&apos;s published inspections.
        </p>
      ) : filtered.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface px-4 py-8 text-center text-sm text-label-secondary">
          No vehicles match these filters.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((unit, index) => (
            <li key={unitKey(unit, index)}>
              <UnitCard dotNumber={dotNumber} unit={unit} />
            </li>
          ))}
        </ul>
      )}

      {filtered.length > shown.length ? (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setVisible((n) => n + PAGE_SIZE)}
          >
            Show {formatCount(Math.min(PAGE_SIZE, filtered.length - shown.length))} more
          </Button>
        </div>
      ) : null}
    </section>
  );
}

const CATEGORY_CHIP_CLASS: Record<CarrierUnit["category"], string> = {
  power_unit: "bg-accent-violet/10 text-accent-violet",
  trailer: "bg-accent-green/10 text-accent-green",
  other: "bg-surface-secondary text-label-secondary",
};

function UnitCard({ dotNumber, unit }: { dotNumber: string; unit: CarrierUnit }) {
  const [open, setOpen] = useState(false);
  const title = unitTitle(unit);
  const plate = primaryPlate(unit);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="overflow-hidden rounded-xl border border-line bg-surface"
    >
      <CollapsibleTrigger className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span
          className={cn(
            "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] leading-none font-semibold uppercase",
            CATEGORY_CHIP_CLASS[unit.category],
          )}
        >
          {UNIT_CATEGORY_LABEL[unit.category]}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm">
            <span className="font-medium text-label">{title.make}</span>
            {title.detail ? <span className="text-label-secondary"> — {title.detail}</span> : null}
          </span>
          <span className="truncate font-mono text-xs text-label-tertiary">
            {unit.vin?.trim() || "No VIN on record"}
            {unit.unit_number ? ` · unit ${unit.unit_number}` : ""}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end">
          <span className="font-mono text-xs text-label">
            {plate.label}
            {plate.others > 0 ? (
              <span className="ml-1 font-sans text-label-tertiary">+{plate.others}</span>
            ) : null}
          </span>
          <span
            className="text-xs text-label-tertiary"
            title={`Last seen ${formatDate(unit.last_seen)}`}
          >
            {formatCount(unit.times_inspected)} insp{unit.times_inspected === 1 ? "" : "s"}
          </span>
        </span>
        <IconChevronDown
          className={cn(
            "size-4 shrink-0 text-label-tertiary transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        {open ? <EquipmentUnitDetail dotNumber={dotNumber} unit={unit} open={open} /> : null}
      </CollapsibleContent>
    </Collapsible>
  );
}
