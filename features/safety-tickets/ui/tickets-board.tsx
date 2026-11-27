"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconPlus } from "@/shared/ui/icons";

import { TicketsTable } from "./tickets-table";

/** Where "New ticket" goes — the Auto / Manual create page (`widgets/create-ticket-page`). */
export const NEW_TICKET_HREF = "/safety/tickets/new";

/** The Tickets page header's "New ticket" (`citation:manage`): opens the create page. */
export function NewTicketButton() {
  const canManage = useCan(PERMISSIONS.CITATION_MANAGE);
  if (!canManage) return null;
  return (
    <Button asChild className="h-9 gap-1.5 rounded-xl border border-transparent px-3 shadow-none">
      <ScopedLink href={NEW_TICKET_HREF}>
        <IconPlus className="size-4" aria-hidden />
        New ticket
      </ScopedLink>
    </Button>
  );
}

/**
 * Safety › Tickets under the page's title header: one white panel on the
 * secondary background with the tickets grid; the Open / Needs duplicate
 * check / All views are the grid toolbar's first dropdown. A row opens the
 * ticket's page; "New ticket" and "Enter MVR" are pages of their own.
 */
export function TicketsBoard() {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
      <div className="flex min-h-[420px] flex-1 flex-col bg-surface">
        <ReportingBoundary name="safety-tickets-list">
          <TicketsTable />
        </ReportingBoundary>
      </div>
    </div>
  );
}
