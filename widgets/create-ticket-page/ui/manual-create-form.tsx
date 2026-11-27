"use client";

import type { ReactNode } from "react";

import { TicketCreateForm, ticketHref } from "@/features/safety-tickets";
import { useScopedRouter } from "@/shared/ui";

/** Manual Create — the whole ticket form on one scrolling card; Save opens the ticket's page. */
export function ManualCreateForm({
  switcher,
  onCancel,
}: {
  switcher: ReactNode;
  onCancel: () => void;
}) {
  const router = useScopedRouter();
  return (
    <TicketCreateForm
      switcher={switcher}
      onCreated={(citation) => router.push(ticketHref(citation.uuid))}
      onCancel={onCancel}
    />
  );
}
