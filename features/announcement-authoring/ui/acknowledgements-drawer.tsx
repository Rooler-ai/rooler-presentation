"use client";

import { useState } from "react";

import type {
  AnnouncementsManageAcknowledgementsStatus,
  OrganizationAnnouncementRead,
} from "@/shared/api/generated/models";
import { formatShortDateTime } from "@/shared/lib/format";
import { FormDrawer, PillTabs, type PillTabItem } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";

import { useAnnouncementAcknowledgementsQuery } from "../hooks/use-announcement-authoring";

type Status = NonNullable<AnnouncementsManageAcknowledgementsStatus>;

export type AcknowledgementsDrawerProps = {
  /** The announcement to list; `null` closes the drawer. */
  announcement: OrganizationAnnouncementRead | null;
  onClose: () => void;
};

/**
 * Who has and has not acknowledged an announcement — its audience resolved now,
 * by name (`…/acknowledgements?status=`), Pending / Acknowledged with their
 * counts. A read-only record view: the drawer without a footer.
 */
export function AcknowledgementsDrawer({ announcement, onClose }: AcknowledgementsDrawerProps) {
  return (
    <FormDrawer
      open={announcement !== null}
      onOpenChange={(open) => !open && onClose()}
      title="Acknowledgements"
      size="md"
    >
      {announcement ? (
        <ReportingBoundary name="announcement-acknowledgements" variant="compact">
          <AcknowledgementsBody key={announcement.uuid} announcement={announcement} />
        </ReportingBoundary>
      ) : null}
    </FormDrawer>
  );
}

function AcknowledgementsBody({ announcement }: { announcement: OrganizationAnnouncementRead }) {
  const [status, setStatus] = useState<Status>("pending");
  const pending = useAnnouncementAcknowledgementsQuery(announcement.uuid, "pending");
  const acknowledged = useAnnouncementAcknowledgementsQuery(announcement.uuid, "acknowledged");
  const list = status === "pending" ? pending : acknowledged;

  const tabs: readonly PillTabItem<Status>[] = [
    { value: "pending", label: "Pending", count: pending.total ?? undefined },
    { value: "acknowledged", label: "Acknowledged", count: acknowledged.total ?? undefined },
  ];

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm leading-5 text-label-secondary">
        <span className="font-medium text-label">{announcement.name}</span> — everyone it is aimed
        at now. Someone who acknowledged it and has since left the audience is still listed as
        acknowledged.
      </p>
      <PillTabs
        items={tabs}
        value={status}
        onChange={setStatus}
        ariaLabel="Acknowledgement status"
      />
      {list.isPending ? (
        <div className="flex flex-col gap-2" aria-busy>
          <Skeleton className="h-11 rounded-xl" />
          <Skeleton className="h-11 rounded-xl" />
          <Skeleton className="h-11 rounded-xl" />
        </div>
      ) : list.isError ? (
        <CompactErrorFallback
          message="Couldn't load the acknowledgements."
          onRetry={() => void list.refetch()}
        />
      ) : list.rows.length === 0 ? (
        <p className="rounded-xl border border-line px-3 py-2.5 text-sm leading-5 text-label-secondary">
          {status === "pending"
            ? "Everyone has acknowledged it."
            : "Nobody has acknowledged it yet."}
        </p>
      ) : (
        <div className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
          {list.rows.map(({ user, acknowledged_at: acknowledgedAt }) => (
            <div key={user.uuid} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm leading-5 font-medium text-label">
                  {user.name || user.email || "Unnamed member"}
                </span>
                <span className="truncate text-xs leading-[18px] text-label-secondary">
                  {user.email ?? "No email"}
                </span>
              </div>
              <span className="shrink-0 text-xs leading-[18px] text-label-secondary tabular-nums">
                {acknowledgedAt ? formatShortDateTime(acknowledgedAt) : "Not yet"}
              </span>
            </div>
          ))}
          {list.hasNextPage ? (
            <div className="flex justify-center p-2">
              <Button
                type="button"
                variant="ghost"
                className="h-8 text-sm text-primary"
                disabled={list.isFetchingNextPage}
                onClick={() => void list.fetchNextPage()}
              >
                {list.isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
