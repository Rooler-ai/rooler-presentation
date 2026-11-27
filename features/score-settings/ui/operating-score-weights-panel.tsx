"use client";

import { useFeature } from "@/shared/feature-access";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";

import { useScoreSettingsQuery } from "../hooks/use-score-settings";
import { OperatingScoreWeightsForm } from "./operating-score-weights-form";

export type OperatingScoreWeightsPanelProps = {
  /** Reports unsaved changes up, so the page can ask before switching away. */
  onDirtyChange?: (dirty: boolean) => void;
};

/**
 * The operating score weights and the driver app switches, as one panel of
 * Administration › Scoring. Reading needs `company_config:read`, saving
 * `company_config:update`. The unit score (beta) always shows; without the
 * `unit-score` feature its group says the weights apply once it is turned on. Per company — the route sits behind `RequireSingleCompany`.
 */
export function OperatingScoreWeightsPanel({ onDirtyChange }: OperatingScoreWeightsPanelProps) {
  const query = useScoreSettingsQuery();
  const canEdit = useCan(PERMISSIONS.COMPANY_CONFIG_UPDATE);
  const unitScore = useFeature("unit-score");

  if (query.isPending || unitScore === undefined) {
    return <Skeleton className="h-96 rounded-2xl" aria-busy />;
  }
  if (query.isError || !query.data) {
    return (
      <CompactErrorFallback
        message="Couldn't load the operating score settings."
        onRetry={() => void query.refetch()}
      />
    );
  }
  return (
    <OperatingScoreWeightsForm
      settings={query.data}
      canEdit={canEdit}
      unitScoreOn={unitScore}
      onDirtyChange={onDirtyChange}
    />
  );
}
