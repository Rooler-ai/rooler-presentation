"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { realtimeEventBus } from "@/shared/realtime/event-bus";
import { useKnownAccessibleCompanies, useScopeKey } from "@/shared/tenancy";
import { showErrorToast, showSuccessToast } from "@/shared/ui";

import { ediTendersKeys, ediTransactionsKeys } from "../api/query-keys";
import { applyTenderDecided, applyTenderReceived } from "./apply-tenders-ws-cache";
import { applyTransactionCreated, applyTransactionUpdated } from "./apply-transactions-ws-cache";
import { ediEventCompany } from "./edi-event-company";

/**
 * `edi:company-{id}` — EDI's own namespace (moved off `live-board:`,
 * permission-gated on `edi_transaction:read`; see docs/guides/edi.md). Same
 * `{ event_type, data }` envelope, so this still goes through
 * `onCompanyEvent` — the event bus only cares about the `event_type` key,
 * not which channel prefix it arrived on.
 *
 * Five events, four cache-patched in place (no invalidate/refetch) plus one
 * toast-only failure signal:
 *  - `edi_tender_received`     → prepend into the tender inbox
 *  - `edi_tender_decided`      → patch the row's status in place
 *  - `edi_transaction_created` → prepend into the ledger
 *  - `edi_transaction_updated` → patch only the changed status tracks
 *  - `edi_document_failed`     → toast only (the durable signal is Novu)
 *
 * The bus hands handlers `data` only, not the envelope's `timestamp` — rows
 * built from these events stamp `created_at`/`updated_at` with receipt time
 * client-side; a later refetch reconciles the real server timestamp.
 *
 * The caches are patched under the page's scope key (the selection's lists),
 * not the bus's init value — the subscription follows the selection. The
 * bus already drops `edi:company-{id}` events of companies outside the
 * selection, so every event here belongs on screen; a row it inserts takes
 * the CHANNEL's company (`ctx`, see `ediEventCompany`), which is what keeps
 * the Company column right under several selected companies.
 */
export function useEdiRealtime() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const accessible = useKnownAccessibleCompanies();

  useEffect(() => {
    const unbind = [
      realtimeEventBus.onCompanyEvent("edi_tender_received", (qc, _scope, data, ctx) => {
        const company = ediEventCompany(ctx, accessible);
        if (company) applyTenderReceived(qc, scopeKey, data, new Date().toISOString(), company);
        else void qc.invalidateQueries({ queryKey: ediTendersKeys.lists(scopeKey) });
        showSuccessToast(`New tender from ${data.partner_name} — ${data.shipment_id}`);
      }),
      realtimeEventBus.onCompanyEvent("edi_tender_decided", (qc, _scope, data) => {
        applyTenderDecided(qc, scopeKey, data);
      }),
      realtimeEventBus.onCompanyEvent("edi_transaction_created", (qc, _scope, data, ctx) => {
        const company = ediEventCompany(ctx, accessible);
        if (company) {
          applyTransactionCreated(qc, scopeKey, data, new Date().toISOString(), company);
        } else {
          void qc.invalidateQueries({ queryKey: ediTransactionsKeys.lists(scopeKey) });
        }
      }),
      realtimeEventBus.onCompanyEvent("edi_transaction_updated", (qc, _scope, data) => {
        applyTransactionUpdated(qc, scopeKey, data);
      }),
      realtimeEventBus.onCompanyEvent("edi_document_failed", (_qc, _scope, data) => {
        showErrorToast(`EDI ${data.document_type} failed for ${data.shipment_id ?? "a shipment"}`);
      }),
    ];

    return () => unbind.forEach((fn) => fn());
  }, [queryClient, scopeKey, accessible]);
}
