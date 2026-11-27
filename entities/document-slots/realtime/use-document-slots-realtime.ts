"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import type { DocumentSlotsRead } from "@/shared/api/generated/models";
import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { documentSlotsKeys } from "../api/query-keys";
import type { DocumentSlotsOwner } from "../model/owner";
import { documentSlotsSignalHitsOwner, hookedTrailerUuid } from "./document-slots-signal";
import { useScopeKey } from "@/shared/tenancy";

/** Coalesce a burst (an upload, then its reading, then `read`) into one refetch. */
const DEBOUNCE_MS = 300;

/**
 * Keeps one owner's Documents tab live: `document_slots.changed` on
 * `fleet:company-{id}` for the owner, or on a truck's page for its hooked-up
 * trailer (read from the cached tab when the signal arrives), refetches the
 * tab. The channel is granted server-side and may be off; then nothing
 * arrives and the tab's own polling while a reading is pending still settles it.
 */
export function useDocumentSlotsRealtime(owner: DocumentSlotsOwner | null) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const ownerType = owner?.type ?? null;
  const ownerUuid = owner?.uuid ?? null;

  useEffect(() => {
    if (!scopeKey || !ownerType || !ownerUuid) return;
    const current = { type: ownerType, uuid: ownerUuid };
    const key = documentSlotsKeys.tab(scopeKey, current);
    let timer: ReturnType<typeof setTimeout> | null = null;
    const off = realtimeEventBus.onFleet("document_slots.changed", (qc, _cid, event) => {
      const trailerUuid = hookedTrailerUuid(qc.getQueryData<DocumentSlotsRead>(key));
      if (!documentSlotsSignalHitsOwner(event, current, trailerUuid)) return;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        void queryClient.invalidateQueries({ queryKey: key });
      }, DEBOUNCE_MS);
    });
    return () => {
      off();
      if (timer !== null) clearTimeout(timer);
    };
  }, [scopeKey, ownerType, ownerUuid, queryClient]);
}
