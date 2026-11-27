"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { useTicketSettings } from "../hooks/use-ticket-settings";
import { TicketSettingsForm } from "./ticket-settings-form";

/**
 * Administration › Safety › Tickets (handoff safety 14 §1 "Settings"): ticket
 * reminder days, the 383.51 window, the 383.31 notice days and the default
 * owner. One company at a time; the route guard is `citation:read`, saving
 * needs `citation:settings`.
 */
export function TicketSettingsPage() {
  const query = useTicketSettings();
  const canEdit = useCan(PERMISSIONS.CITATION_SETTINGS);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Tickets"
        description="Set the ticket reminders, the serious-violation window, when a driver's conviction notice is due, and who owns a ticket by default."
      />
      {query.isPending ? (
        <Skeleton className="h-48 rounded-2xl" aria-busy />
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the ticket settings."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <TicketSettingsForm settings={query.data} canEdit={canEdit} />
      )}
    </div>
  );
}
