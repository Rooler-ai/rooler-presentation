"use client";

import { ScopedLink } from "@/shared/ui";
import type { ReactNode } from "react";

import {
  BehavioralScoreSection,
  useDriverBehavioralScoreView,
} from "@/entities/driver-behavioral-score";
import {
  SafetyScorePill,
  SafetyScorePillSkeleton,
  useDriverSafetyScoreView,
} from "@/entities/driver-safety-score";
import { TriggerVoiceCallButton, recipientPhones } from "@/entities/voice-assistant";
import { cn } from "@/shared/lib/cn";
import { ReportingBoundary } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconArrowNarrowLeft, IconDotsVertical, IconEdit02 } from "@/shared/ui/icons";

export type DriverDetailPageHeaderProps = {
  /** Driver's full name — the page title next to the back arrow; null while it loads (a bar). */
  name: string | null;
  /** Where the back arrow goes (the drivers table). */
  backHref: string;
  phone?: string | null;
  secondaryPhone?: string | null;
  /** Attaches AI calls placed from here to this driver (`owner_uuid`). */
  driverUuid?: string;
  /** Edit mode swaps the action cluster for Cancel / Save (Figma 1660:119132). */
  isEditing?: boolean;
  /** Absent until the driver record has loaded (and without `driver:update`). */
  onStartEdit?: () => void;
  /** The driver is loading and Edit will be offered: the button shows, disabled, meanwhile. */
  editLoading?: boolean;
  onCancelEdit?: () => void;
  onSaveEdit?: () => void;
  isSaving?: boolean;
  /**
   * Extra items appended to the ⋮ menu (e.g. Offboard driver). Composed in the
   * widget layer, so the route passes them in.
   */
  menuSlot?: ReactNode;
  /**
   * Beside the name: the driver's company badge, or "Unassigned" + Assign for a
   * pool driver. Composed in the route (the Assign flow is a widget).
   */
  titleAside?: ReactNode;
  /**
   * The rule under the bar. Off while the warnings banner shows: the banner's
   * own rule then parts the header block from the tab strip (Figma 6982:124687).
   */
  bordered?: boolean;
};

/**
 * Driver detail page header (Figma 1389:104443): a 55px bar with the back arrow
 * and driver name on the left, and the Edit / overflow actions on the right.
 * Outside edit mode the actions open with the driver's scores — the same
 * pill and hover breakdown as the hiring case header (Figma 5562:82203):
 * the safety score ("No score yet" while no source has data; nothing without
 * `driver:read` + `inspection:read`) with the behavioral score after a rule
 * ("Behavior 82", `driver_score:read`). The hover card holds both as tabs
 * ("Safety 87" | "Behavior 82"). The driver's reviews are on the HR tab.
 */
export function DriverDetailPageHeader({
  name,
  backHref,
  phone,
  secondaryPhone,
  driverUuid,
  isEditing = false,
  onStartEdit,
  editLoading = false,
  onCancelEdit,
  onSaveEdit,
  menuSlot,
  titleAside,
  isSaving = false,
  bordered = true,
}: DriverDetailPageHeaderProps) {
  const { view: score, isLoading: scoreLoading } = useDriverSafetyScoreView(driverUuid);
  const behavioral = useDriverBehavioralScoreView(driverUuid);

  return (
    // 55px with the rule inside, like the sidebar's company row beside it and
    // every section page's header, so the two lines meet. Without the rule
    // (warnings banner) the bar keeps its height: nothing shifts when it goes.
    <header
      className={cn(
        "flex h-[55px] shrink-0 items-center justify-between gap-4 bg-surface px-4 py-3",
        bordered && "border-b border-line",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <ScopedLink href={backHref} className="flex min-w-0 items-center gap-2">
          <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
          {name === null ? (
            <span className="flex h-8 items-center" aria-label="Loading driver">
              <Skeleton className="h-5 w-40" />
            </span>
          ) : (
            <span className="truncate text-xl/8 font-medium text-label">{name}</span>
          )}
        </ScopedLink>
        {titleAside ? <span className="flex shrink-0 items-center gap-2">{titleAside}</span> : null}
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
            <ReportingBoundary
              name="driver-safety-score"
              variant="compact"
              fallbackClassName="h-9 w-10"
            >
              {scoreLoading ? (
                <SafetyScorePillSkeleton />
              ) : (
                <SafetyScorePill
                  view={score}
                  secondary={
                    behavioral.status === "hidden"
                      ? null
                      : {
                          label: "Behavior",
                          title: "Behavioral score",
                          score: behavioral.status === "ready" ? behavioral.view.score : null,
                        }
                  }
                >
                  {behavioral.status === "hidden" ? null : (
                    <BehavioralScoreSection state={behavioral} />
                  )}
                </SafetyScorePill>
              )}
            </ReportingBoundary>

            {/* Carried over from the driver detail drawer's header, which this
                bar replaces on the page. */}
            <TriggerVoiceCallButton
              owner={{ owner_type: "driver", owner_uuid: driverUuid }}
              presetToNumbers={recipientPhones(phone, secondaryPhone)}
              size="default"
              className="h-9 px-3"
            />

            {/* Disabled, not missing, while the driver loads — the bar keeps its shape. */}
            {onStartEdit || editLoading ? (
              <Button
                variant="outline"
                className="h-9 px-3"
                onClick={onStartEdit}
                disabled={!onStartEdit}
              >
                <IconEdit02 className="size-4" aria-hidden="true" />
                Edit driver
              </Button>
            ) : null}
          </>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="size-9 p-0" aria-label="More driver actions">
              <IconDotsVertical className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">{menuSlot}</DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
