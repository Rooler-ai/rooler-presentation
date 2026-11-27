"use client";

import { useState } from "react";

import { SafetyRecordRailCard } from "@/entities/safety";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconEdit02 } from "@/shared/ui/icons";

import { useCrashPermissions } from "../../hooks/use-crash-permissions";
import { useCrashDetailQuery } from "../../hooks/use-crash-queries";
import { EditCrashDialog } from "./edit-crash-dialog";
import { CrashInfo, CrashLocation } from "./rail/crash-rail";

/**
 * The crash's pieces on its file page (`/safety/crashes/{uuid}/file`,
 * `/safety/incident-files/{uuid}` — FRONTEND-321 "one crash file page"):
 * the crash page's Crash info and Location rail cards, and its Edit. The
 * incident-file view takes them as slots from the app layer (a feature can't
 * import another). Each loads the crash itself (`inspection:read`; the view
 * only renders them for it) and shares the crash page's cache.
 */
export function CrashFileRailCards({ crashUuid }: { crashUuid: string }) {
  const { data: crash, isPending, isError } = useCrashDetailQuery(crashUuid);
  const [editOpen, setEditOpen] = useState(false);

  if (isError) return null;
  if (isPending || !crash) {
    // Crash info's and Location's shape, so the rail doesn't jump.
    return (
      <>
        <div aria-busy className="flex flex-col gap-3 bg-surface px-4 py-3">
          <Skeleton className="h-5 w-28" />
          {Array.from({ length: 8 }, (_, row) => (
            <Skeleton key={row} className="h-3.5 w-3/4" />
          ))}
        </div>
        <div aria-busy className="flex flex-col gap-3 bg-surface px-4 py-3">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-[150px] rounded-2xl" />
        </div>
      </>
    );
  }
  return (
    <>
      <SafetyRecordRailCard name="incident-file-crash-info">
        <CrashInfo crash={crash} onEdit={() => setEditOpen(true)} />
      </SafetyRecordRailCard>
      <SafetyRecordRailCard name="incident-file-crash-location">
        <CrashLocation crash={crash} />
      </SafetyRecordRailCard>
      <EditCrashDialog crash={crash} open={editOpen} onOpenChange={setEditOpen} />
    </>
  );
}

/** The file page header's Edit (the crash page's): edits the crash, `crash:update`. */
export function CrashFileEditButton({ crashUuid }: { crashUuid: string }) {
  const { canUpdate } = useCrashPermissions();
  const { data: crash } = useCrashDetailQuery(crashUuid);
  const [open, setOpen] = useState(false);

  if (!canUpdate || !crash) return null;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 gap-1.5 rounded-[10px] border-line px-3 shadow-none"
        onClick={() => setOpen(true)}
      >
        <IconEdit02 className="size-4" aria-hidden />
        Edit
      </Button>
      <EditCrashDialog crash={crash} open={open} onOpenChange={setOpen} />
    </>
  );
}
