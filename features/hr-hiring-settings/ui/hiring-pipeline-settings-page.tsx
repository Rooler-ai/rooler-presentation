"use client";

import { useCallback, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { ConfirmDialog, SegmentedControl, useScopedRouter } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { useHiringSettingsQuery } from "../hooks/use-hiring-settings";
import { useHiringSettingsRealtime } from "../hooks/use-hiring-settings-realtime";
import {
  DEFAULT_POSITION_TYPE,
  POSITION_QUERY_PARAM,
  POSITION_TYPE_OPTIONS,
  isHiringPositionType,
} from "../model/constants";
import type { HiringPositionType } from "../model/types";
import { HiringPipelineSettingsForm } from "./hiring-pipeline-settings-form";
import { useScopeKey } from "@/shared/tenancy";

/** `?position=` → a position type (anything unknown = company driver). */
const usePositionParam = () => {
  const searchParams = useSearchParams();
  const raw = searchParams.get(POSITION_QUERY_PARAM);
  const positionType: HiringPositionType = isHiringPositionType(raw) ? raw : DEFAULT_POSITION_TYPE;
  return { positionType, searchParams };
};

/**
 * Administration › HR settings › Hiring pipeline (docs/guides/hr/11): one long
 * page per position type — Steps, Hiring requirements (+ MVR, PSP, Clearinghouse,
 * Background), Insurance notification, Consent email — and a sticky
 * Discard / Save footer. The position type lives in `?position=`; switching with
 * unsaved changes asks to discard them first. Only what changes per position
 * type lives here: the company-wide hiring rules and AI calls have their own
 * pages (Hiring rules, AI calls).
 */
export function HiringPipelineSettingsPage() {
  const scopeKey = useScopeKey();
  const router = useScopedRouter();
  const pathname = usePathname();
  const { positionType, searchParams } = usePositionParam();
  const query = useHiringSettingsQuery(positionType);
  useHiringSettingsRealtime();

  const [isDirty, setIsDirty] = useState(false);
  const [pendingPosition, setPendingPosition] = useState<HiringPositionType | null>(null);

  const goTo = (next: HiringPositionType) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === DEFAULT_POSITION_TYPE) params.delete(POSITION_QUERY_PARAM);
    else params.set(POSITION_QUERY_PARAM, next);
    const qs = params.toString();
    setIsDirty(false);
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const onPositionChange = (next: HiringPositionType) => {
    if (next === positionType) return;
    if (isDirty) setPendingPosition(next);
    else goTo(next);
  };

  const { refetch } = query;
  // `undefined` when the refetch fails (`data` would still be the cached, stale read).
  const reload = useCallback(async () => {
    const result = await refetch();
    return result.isError ? undefined : result.data;
  }, [refetch]);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Hiring pipeline"
        description="Per position type: the steps every candidate goes through and the rules each check uses. Rules for the whole company are under Hiring rules and AI calls; score weights under Scoring."
        actions={
          <SegmentedControl
            value={positionType}
            onValueChange={onPositionChange}
            options={POSITION_TYPE_OPTIONS}
            ariaLabel="Position type"
          />
        }
      />

      {query.isPending ? (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the hiring pipeline settings."
          onRetry={() => void refetch()}
        />
      ) : (
        <HiringPipelineSettingsForm
          // A new position type is a new form (fresh defaults and base_version).
          key={positionType}
          scopeKey={scopeKey}
          positionType={positionType}
          settings={query.data}
          reload={reload}
          onDirtyChange={setIsDirty}
        />
      )}

      <ConfirmDialog
        open={pendingPosition !== null}
        onOpenChange={(open) => {
          if (!open) setPendingPosition(null);
        }}
        title="Discard unsaved changes?"
        description="Your changes to this position type's pipeline haven't been saved."
        confirmLabel="Discard"
        onConfirm={() => {
          const next = pendingPosition;
          setPendingPosition(null);
          if (next) goTo(next);
        }}
      />
    </div>
  );
}
