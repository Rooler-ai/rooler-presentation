"use client";

import { useCallback, useState } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, SegmentedControl } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";

import { useScoreSettingsQuery } from "../../hooks/use-score-settings";
import {
  DEFAULT_POSITION_TYPE,
  POSITION_TYPE_OPTIONS,
  type ScorePositionType,
} from "../../model/position-types";
import { HiringSafetyScoresForm } from "./hiring-safety-scores-form";

export type HiringSafetyScoresPanelProps = {
  /** Reports unsaved changes up, so the page can ask before switching away. */
  onDirtyChange?: (dirty: boolean) => void;
};

/**
 * The hiring score and driver safety score settings, as one panel of
 * Administration › Scoring (`/scores/settings` `position_types`). Kept per
 * position type: the switch beside the title picks one and asks before discarding
 * unsaved changes. Reading needs `company_config:read`, saving
 * `company_config:update`. Per company — the route sits behind
 * `RequireSingleCompany`.
 */
export function HiringSafetyScoresPanel({ onDirtyChange }: HiringSafetyScoresPanelProps) {
  const query = useScoreSettingsQuery();
  const canEdit = useCan(PERMISSIONS.COMPANY_CONFIG_UPDATE);
  const [positionType, setPositionType] = useState<ScorePositionType>(DEFAULT_POSITION_TYPE);
  const [pendingPosition, setPendingPosition] = useState<ScorePositionType | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const reportDirty = useCallback(
    (dirty: boolean) => {
      setIsDirty(dirty);
      onDirtyChange?.(dirty);
    },
    [onDirtyChange],
  );

  const goTo = (next: ScorePositionType) => {
    reportDirty(false);
    setPositionType(next);
  };

  const onPositionChange = (next: ScorePositionType) => {
    if (next === positionType) return;
    if (isDirty) setPendingPosition(next);
    else goTo(next);
  };

  const positionSwitch = (
    <SegmentedControl
      value={positionType}
      onValueChange={onPositionChange}
      options={POSITION_TYPE_OPTIONS}
      ariaLabel="Position type"
    />
  );

  return (
    <>
      {query.isPending ? (
        <Skeleton className="h-96 rounded-2xl" aria-busy />
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the hiring and safety score settings."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <HiringSafetyScoresForm
          // A new position type is a new form (fresh defaults, no stale errors).
          key={positionType}
          positionType={positionType}
          settings={query.data}
          canEdit={canEdit}
          onDirtyChange={reportDirty}
          action={positionSwitch}
        />
      )}
      <ConfirmDialog
        open={pendingPosition !== null}
        onOpenChange={(open) => {
          if (!open) setPendingPosition(null);
        }}
        title="Discard unsaved changes?"
        description="Your changes to this position type's scores haven't been saved."
        confirmLabel="Discard"
        onConfirm={() => {
          const next = pendingPosition;
          setPendingPosition(null);
          if (next) goTo(next);
        }}
      />
    </>
  );
}
