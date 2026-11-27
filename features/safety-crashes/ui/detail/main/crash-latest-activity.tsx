"use client";

import { useQuery } from "@tanstack/react-query";

import {
  SafetyMainPanel,
  SafetyPanelEmpty,
  SafetyPanelLinesSkeleton,
  safetyPanelButtonClass,
} from "@/entities/safety";
import { crashesGetCrashActivity } from "@/shared/api/generated/crashes/crashes";
import { formatRelativeDayTime } from "@/shared/lib/format-relative-day-time";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";

import { crashKeys } from "../../../api/query-keys";
import { useCrashPermissions } from "../../../hooks/use-crash-permissions";

/** How many entries Main shows; the Activity tab has the rest. */
const LATEST_COUNT = 4;

/**
 * `GET /crashes/{uuid}/activity` (handoff 39), newest first. Its own key under
 * the crash's activity key — that one is the Activity tab's — so every crash
 * write and `area = "crashes"` still refresh it.
 */
const useLatestCrashActivity = (crashUuid: string) => {
  const scopeKey = useScopeKey();
  const { canRead } = useCrashPermissions();
  const canReadInspections = useCan(PERMISSIONS.INSPECTION_READ);
  return useQuery({
    queryKey: [...crashKeys.activity(scopeKey, crashUuid), "latest"],
    queryFn: ({ signal }) => crashesGetCrashActivity(crashUuid, { signal }),
    select: (list) => (list.items ?? []).slice(0, LATEST_COUNT),
    enabled: Boolean(scopeKey) && Boolean(crashUuid) && (canRead || canReadInspections),
  });
};

/**
 * Latest activity on Main (FRONTEND-322 #2): the crash's last four events —
 * the title, who did it (a person or Rooler) and when, the body under it —
 * and "See all" to the Activity tab.
 */
export function CrashLatestActivity({
  crashUuid,
  activityHref,
}: {
  crashUuid: string;
  /** The Activity tab of this page. */
  activityHref: string;
}) {
  const activity = useLatestCrashActivity(crashUuid);
  const items = activity.data ?? [];

  return (
    <SafetyMainPanel
      name="safety-crash-latest-activity"
      title="Latest activity"
      chip={
        <Button asChild variant="outline" className={safetyPanelButtonClass}>
          <ScopedLink href={activityHref} scroll={false}>
            See all
          </ScopedLink>
        </Button>
      }
    >
      {activity.isPending ? (
        <SafetyPanelLinesSkeleton />
      ) : activity.isError ? (
        <SafetyPanelEmpty>Couldn’t load the activity.</SafetyPanelEmpty>
      ) : items.length === 0 ? (
        <SafetyPanelEmpty>Nothing has happened on this crash yet.</SafetyPanelEmpty>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((entry) => (
            <li key={entry.key} className="flex min-w-0 flex-col gap-0.5 font-medium">
              <p className="text-sm/5 font-semibold break-words text-label">{entry.title}</p>
              <p className="text-xs/4 text-label-secondary">
                {[entry.author.name, entry.at ? formatRelativeDayTime(entry.at) : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {entry.body ? (
                <p className="line-clamp-2 text-xs/4 text-label-tertiary">{entry.body}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </SafetyMainPanel>
  );
}
