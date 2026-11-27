"use client";

import { memo, useMemo, useState } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { SearchField, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconPlus } from "@/shared/ui/icons";

import { EdiDetailModal } from "../shared";
import type {
  EdiPartnerRead,
  EdiSetupRequestRead,
  EdiSetupRequestStatus,
} from "@/shared/api/generated/models";

import { useEdiPartnerDetailQuery } from "../../hooks/use-edi-partner-detail-query";
import { useInfiniteEdiPartnersQuery } from "../../hooks/use-edi-partners-query";
import { useEdiSetupRequestDetailQuery } from "../../hooks/use-edi-setup-request-detail-query";
import { useInfiniteEdiSetupRequestsQuery } from "../../hooks/use-edi-setup-requests-query";
import { PARTNER_CONNECTION_LABELS, SETUP_REQUEST_STATUS_LABELS } from "../../model/status-labels";
import { CreateEdiSetupRequestDialog } from "../setup-requests/create-edi-setup-request-dialog";
import { SetupRequestDetailModal } from "../setup-requests/setup-request-detail-modal";
import { PartnerCard } from "./partner-card";
import { PartnerDetailModal } from "./partner-detail-modal";

/** Requests still on their way to becoming a partner — shown as pending cards. */
const PENDING_REQUEST_STATUSES: EdiSetupRequestStatus[] = [
  "requested",
  "in_review",
  "in_setup",
  "testing",
];

/** Closed-without-a-partner history, kept visible but muted. */
const CLOSED_REQUEST_STATUSES: EdiSetupRequestStatus[] = ["rejected", "cancelled"];

/**
 * Addresses both modal kinds without two open-states. The `name` rides along
 * from the card that was clicked so the modal's title bar is right on the first
 * frame — the record itself is a request behind it.
 */
type SelectedCard = { kind: "partner" | "request"; uuid: string; name: string } | null;

/**
 * One board for every EDI counterparty (Figma 3435:42614, replacing the
 * Partners/Setup tab pair): connected partners and pending onboarding requests
 * as one uniform grid of 201px cards, each carrying its own stage pill. An
 * approved request that already became a partner is hidden — its partner card
 * IS that counterparty now; rejected/cancelled requests stay visible as
 * history. Clicking a card opens the stage's own drawer.
 *
 * Both lists load whole (counts here are units-to-tens), so the search field
 * filters what is already in memory rather than round-tripping — which is why
 * it is not debounced and there is no loading state behind it.
 */
export function PartnersBoard() {
  const canCreate = useCan(PERMISSIONS.EDI_SETUP_REQUEST_CREATE);
  // Both lists span the selection; under several companies each card names
  // the company it trades for (one partner can be connected to two of them).
  const showCompany = useShowCompanyColumn();
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<SelectedCard>(null);

  const partnersQuery = useInfiniteEdiPartnersQuery({ limit: 100 });
  const requestsQuery = useInfiniteEdiSetupRequestsQuery({ limit: 100 });

  const partners: EdiPartnerRead[] = partnersQuery.rows ?? [];

  const requests = useMemo(() => {
    const rows: EdiSetupRequestRead[] = requestsQuery.rows ?? [];
    const visible = rows.filter(
      (r) =>
        !r.trading_partner &&
        (PENDING_REQUEST_STATUSES.includes(r.status) || CLOSED_REQUEST_STATUSES.includes(r.status)),
    );
    // Pending first, closed history last.
    return [...visible].sort(
      (a, b) =>
        Number(CLOSED_REQUEST_STATUSES.includes(a.status)) -
        Number(CLOSED_REQUEST_STATUSES.includes(b.status)),
    );
  }, [requestsQuery.rows]);

  const [search, setSearch] = useState("");
  const needle = search.trim().toLowerCase();
  const matches = (name: string | null | undefined) =>
    needle === "" || (name ?? "").toLowerCase().includes(needle);

  const visiblePartners = partners.filter((p) => matches(p.partner_organization_name));
  const visibleRequests = requests.filter((r) => matches(r.partner_name));

  const isLoading = partnersQuery.isLoading || requestsQuery.isLoading;
  const total = visiblePartners.length + visibleRequests.length;
  const isEmpty = !isLoading && total === 0;
  const isSearchMiss = isEmpty && needle !== "";

  const partnerDetail = useEdiPartnerDetailQuery(
    selected?.kind === "partner" ? selected.uuid : null,
  );
  const requestDetail = useEdiSetupRequestDetailQuery(
    selected?.kind === "request" ? selected.uuid : null,
  );

  const detailQuery = selected?.kind === "partner" ? partnerDetail : requestDetail;
  const isDetailPending = Boolean(selected) && !detailQuery.data;
  const closeDetail = (next: boolean) => (next ? undefined : setSelected(null));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pt-4">
      {/* The tab bar sits directly above, so the row needs its own air. The
          search field stays even for a user who cannot create partners — it is
          how they find one among a screenful of cards. */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <SearchField
          value={search}
          onChange={setSearch}
          aria-label="Search partners"
          className="w-[240px]"
        />
        {canCreate ? (
          <Button
            className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
            onClick={() => setCreateOpen(true)}
          >
            <IconPlus className="mr-1.5 size-4" /> Set up new partner
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex flex-wrap gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[172px] w-[201px] rounded-xl" />
          ))}
        </div>
      ) : isEmpty ? (
        <p className="py-16 text-center text-sm text-label-tertiary">
          {isSearchMiss
            ? `No partner matches “${search.trim()}”.`
            : "No partners yet — set up your first one to start trading documents."}
        </p>
      ) : (
        /* Fixed-width cards wrapping, not a column grid: the design sizes the
           card, and a grid would stretch it to whatever the viewport divides by. */
        <div className="flex flex-wrap gap-3">
          {visiblePartners.map((partner) => (
            <PartnerCard
              key={partner.uuid}
              name={partner.partner_organization_name ?? "—"}
              logoUrl={partner.logo_url}
              statusLabel={PARTNER_CONNECTION_LABELS[partner.status]}
              tone={partner.status === "active" ? "connected" : "closed"}
              company={showCompany ? partner.company : undefined}
              onOpen={() =>
                setSelected({
                  kind: "partner",
                  uuid: partner.uuid,
                  name: partner.partner_organization_name ?? "EDI Partner",
                })
              }
            />
          ))}
          {visibleRequests.map((request) => (
            <PartnerCard
              key={request.uuid}
              name={request.partner_name}
              statusLabel={SETUP_REQUEST_STATUS_LABELS[request.status]}
              tone={CLOSED_REQUEST_STATUSES.includes(request.status) ? "closed" : "pending"}
              company={showCompany ? request.company : undefined}
              onOpen={() =>
                setSelected({
                  kind: "request",
                  uuid: request.uuid,
                  name: "EDI Partner Agreement",
                })
              }
            />
          ))}
        </div>
      )}

      {/* The record is a second request behind the list, so the modal opens on
          a skeleton rather than after a pause with nothing on screen. Each
          real modal mounts only once its record is in hand — they take a
          non-optional `data`, which is what keeps every field inside them free
          of undefined-checks. */}
      {isDetailPending ? (
        <EdiDetailModal open title={selected?.name ?? ""} onOpenChange={closeDetail}>
          {detailQuery.isError ? (
            <p className="py-12 text-center text-sm text-label-tertiary">
              Failed to load this record.{" "}
              <button
                type="button"
                onClick={() => void detailQuery.refetch()}
                className="cursor-pointer font-medium text-primary underline"
              >
                Try again
              </button>
            </p>
          ) : (
            <>
              <Skeleton className="h-40 rounded-xl" />
              <Skeleton className="h-56 rounded-xl" />
            </>
          )}
        </EdiDetailModal>
      ) : null}

      {selected?.kind === "partner" && partnerDetail.data ? (
        <PartnerDetailModal data={partnerDetail.data} open onOpenChange={closeDetail} />
      ) : null}

      {selected?.kind === "request" && requestDetail.data ? (
        <SetupRequestDetailModal data={requestDetail.data} open onOpenChange={closeDetail} />
      ) : null}

      <CreateEdiSetupRequestDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}

export default memo(PartnersBoard);
