"use client";

import type { ReactNode } from "react";

import { TruckScorePill } from "@/entities/truck-health-score";
import type { TruckOverviewRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import {
  copyToClipboardWithToast,
  OutlineStatusBadge,
  ReportingBoundary,
  ScopedLink,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconArrowNarrowLeft, IconDotsVertical, IconEdit02 } from "@/shared/ui/icons";

import { truckTypeLabel } from "../../lib/truck-overview";
import { TRUCK_STATUS_CONFIG } from "../../model";

/** The status pill's colour per truck status — the app's status palette as tokens. */
const STATUS_TONE_CLASS: Record<string, string> = {
  available: "border-accent-green text-accent-green",
  in_use: "border-accent-blue text-accent-blue",
  maintenance: "border-accent-orange text-accent-orange",
  out_of_service: "border-accent-red text-accent-red",
};

export type TruckDetailPageHeaderProps = {
  /** Truck number — the page title next to the back arrow. */
  name: string;
  /** Where the back arrow goes (the trucks table). */
  backHref: string;
  truckUuid: string;
  /**
   * The page overview — the status / type pills beside the number. Absent
   * while it loads or when it failed: the bar then shows the number alone.
   */
  overview?: TruckOverviewRead;
  /** Edit mode swaps the action cluster for Cancel / Save, as on the driver page. */
  isEditing?: boolean;
  /** Absent until the truck record has loaded — the button hides meanwhile. */
  onStartEdit?: () => void;
  onCancelEdit?: () => void;
  onSaveEdit?: () => void;
  isSaving?: boolean;
  /**
   * Extra items appended to the ⋮ menu (the company Assign / Transfer /
   * Unassign actions). Composed in the widget layer, so the route passes them in.
   */
  menuSlot?: ReactNode;
};

/**
 * Truck detail page header (Figma 1686:122946): a 54px bar with the back arrow
 * and truck number on the left, and the Edit / overflow actions on the right.
 * Beside the number, as the candidate page does (Figma 5673:80983): the status
 * pill and the type pill ("Tractor, sleeper"). Outside edit mode the actions
 * open with the truck's scores — truck health, and the unit score (beta)
 * while the `unit-score` feature is on — the driver page's pill and hover card.
 */
export function TruckDetailPageHeader({
  name,
  backHref,
  truckUuid,
  overview,
  isEditing = false,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  isSaving = false,
  menuSlot,
}: TruckDetailPageHeaderProps) {
  return (
    <header className="flex h-[54px] shrink-0 items-center justify-between gap-4 bg-surface px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <ScopedLink href={backHref} className="flex min-w-0 shrink-0 items-center gap-2">
          <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
          <span className="sr-only">Back: </span>
          <h1 className="truncate text-xl/8 font-medium text-label">{name}</h1>
        </ScopedLink>
        {overview ? <TruckHeaderFacts overview={overview} /> : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {isEditing ? (
          <>
            <Button
              variant="outline"
              className="h-9 px-4"
              onClick={onCancelEdit}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button className="h-9 px-4" onClick={onSaveEdit} disabled={isSaving}>
              {isSaving ? <Spinner className="size-4" /> : null}
              Save
            </Button>
          </>
        ) : (
          <>
            <ReportingBoundary name="truck-scores" variant="compact" fallbackClassName="h-9 w-10">
              <TruckScorePill truckUuid={truckUuid} />
            </ReportingBoundary>
            {onStartEdit ? (
              <Button variant="outline" className="h-9 px-3" onClick={onStartEdit}>
                <IconEdit02 className="size-4" aria-hidden="true" />
                Edit truck
              </Button>
            ) : null}
          </>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="size-9 p-0" aria-label="More truck actions">
              <IconDotsVertical className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => void copyToClipboardWithToast(truckUuid, "Truck ID")}>
              Copy truck ID
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => void copyToClipboardWithToast(window.location.href, "Link")}
            >
              Copy link
            </DropdownMenuItem>
            {menuSlot}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

/** Status and type pills. */
function TruckHeaderFacts({ overview }: { overview: TruckOverviewRead }) {
  const { truck } = overview;
  const status = TRUCK_STATUS_CONFIG.find((entry) => entry.apiValue === truck.status);
  const typeLabel = truckTypeLabel(truck.unit_type, truck.cab_type);

  return (
    <div className="flex min-w-0 items-center gap-2">
      <OutlineStatusBadge
        wide
        label={status?.label ?? truck.status}
        className={cn("leading-4.5", STATUS_TONE_CLASS[truck.status] ?? "text-label-secondary")}
      />
      {typeLabel ? (
        <OutlineStatusBadge wide label={typeLabel} className="leading-4.5 text-label-secondary" />
      ) : null}
    </div>
  );
}
