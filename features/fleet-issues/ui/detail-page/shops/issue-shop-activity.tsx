"use client";

import { useState, type ReactNode } from "react";

import { OutlineStatusBadge, PillTabs } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { VoiceCallCard } from "@/entities/voice-assistant";

import { formatShopQuotedPrice, selectedShopEntries } from "../../../lib/shop-search";
import { useIssueShops } from "./issue-shops-context";
import {
  ShopCardCallButton,
  ShopCardMapsButton,
  ShopPlaceCard,
  shopCardActionClass,
  shopDirectMiles,
} from "./shop-place-card";

type ActivityTab = "selected" | "calls";

const EMPTY_COPY = {
  selected: "No repair shop selected yet — pick one under Repair shops.",
  /* The Call button is hidden without `voice:call` — don't point at it then. */
  calls: "No calls made yet — press Call on a shop to have an assistant phone it.",
  callsReadOnly: "No AI calls have been placed to this issue's shops yet.",
} as const;

/**
 * The rail's "Notes&Activity"-style block (Figma 3260:71804): a TapBar over
 * ActivityCards.
 *
 * - "Services used" = every shop ever SELECTED on the issue (live choice wears
 *   the green "Selected" pill, superseded picks "Previously selected").
 * - "Calls made" = the AI calls placed to this issue's shops through the
 *   company's assistants (/agents/assistants), newest first, each linking to
 *   its full record in Agents › Logs. Matched by dialled number — see
 *   `useIssueCalls` for the caveat.
 *
 * Reads the shop hunt through {@link useIssueShops}, so a pick in the shops
 * column or a call triggered anywhere on the page lands here instantly, and
 * "Update quote" opens the panel's one quote dialog (`reviseQuote`) — one
 * mutation, one in-flight flag, one toast, shared with the results column.
 * Expanding a shop card here does NOT record a view — the audit trail belongs
 * to the results list. Mounted in both read and edit mode: shop and call state
 * commit server-side immediately and never ride on Save / Cancel.
 */
export function IssueShopActivity() {
  const [tab, setTab] = useState<ActivityTab>("selected");
  const [expandedPlaceId, setExpandedPlaceId] = useState<string | null>(null);

  const {
    issue,
    searches,
    isLoadingSearches,
    canUpdate,
    reviseQuote,
    isSelecting,
    calls,
    isLoadingCalls,
    isCallsError,
    canViewCalls,
    shopByPlaceId,
    callOwnerFor,
  } = useIssueShops();
  const canPlaceCalls = useCan(PERMISSIONS.VOICE_CALL);

  const selected = selectedShopEntries(searches);

  return (
    <section className="flex flex-1 flex-col gap-3 bg-surface px-4 pt-3 pb-4">
      <PillTabs
        /* The rail is a flex column, which would stretch the track edge to
           edge; Figma's TapBar hugs its two tabs (3267:72213). */
        className="self-start"
        items={[
          { value: "selected", label: "Services used", count: selected.length },
          /* The tab stays without `voice:read` (the layout matches Figma) — the
             body says why it is empty; no chip, since "0" would read as data. */
          { value: "calls", label: "Calls made", count: canViewCalls ? calls.length : undefined },
        ]}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setExpandedPlaceId(null);
        }}
      />

      {tab === "calls" ? (
        !canViewCalls ? (
          <ActivityEmpty>Call history is not available for your role.</ActivityEmpty>
        ) : isLoadingCalls ? (
          <ActivityLoading />
        ) : isCallsError ? (
          <ActivityEmpty>Could not load call history.</ActivityEmpty>
        ) : calls.length === 0 ? (
          <ActivityEmpty>
            {canPlaceCalls ? EMPTY_COPY.calls : EMPTY_COPY.callsReadOnly}
          </ActivityEmpty>
        ) : (
          <ul className="flex flex-col gap-2">
            {calls.map((call) => {
              const placeId = call.metadata?.place_id;
              const shop = typeof placeId === "string" ? shopByPlaceId.get(placeId) : undefined;
              return (
                <VoiceCallCard
                  key={call.uuid}
                  call={call}
                  title={shop?.name ?? null}
                  subtitle={shop?.address ?? null}
                  /* `CallsBoard` reads `?call=` (useUrlParam) and opens the
                     detail dialog; the zone is gated on voice:read = canViewCalls. */
                  logsHref={`/agents/logs?call=${call.uuid}`}
                />
              );
            })}
          </ul>
        )
      ) : isLoadingSearches ? (
        <ActivityLoading />
      ) : selected.length === 0 ? (
        <ActivityEmpty>{EMPTY_COPY.selected}</ActivityEmpty>
      ) : (
        <ul className="flex flex-col gap-2">
          {selected.map((entry, index) => {
            const { place, search, isLiveChoice } = entry;
            const placeId = place.place_id ?? null;
            const expanded = placeId != null && placeId === expandedPlaceId;
            const hasQuote = Boolean(search.quoted_price || search.quoted_for);

            return (
              <ShopPlaceCard
                key={placeId ?? `${search.uuid}-${index}`}
                place={place}
                miles={shopDirectMiles(issue, place)}
                expanded={expanded}
                disabled={!placeId}
                onToggle={() => setExpandedPlaceId(expanded ? null : placeId)}
                badge={
                  isLiveChoice ? (
                    <OutlineStatusBadge label="Selected" wide className="text-accent-green" />
                  ) : (
                    <OutlineStatusBadge
                      label="Previously selected"
                      wide
                      className="text-label-tertiary"
                    />
                  )
                }
                extraLine={
                  /* Quoted over the phone by a person — Google Places carries
                     no pricing. Shown here because nothing else on the page
                     keeps the quote permanently visible. */
                  hasQuote ? (
                    <p className="text-sm/5 text-label">
                      <span className="text-label-secondary">Quoted </span>
                      {formatShopQuotedPrice(search.quoted_price)}
                      {search.quoted_for ? (
                        <span className="text-label-secondary"> · {search.quoted_for}</span>
                      ) : null}
                    </p>
                  ) : null
                }
                footer={
                  <>
                    <div className="flex items-start gap-1.5">
                      <ShopCardCallButton place={place} owner={callOwnerFor(place)} />
                      <ShopCardMapsButton mapsUrl={place.maps_url} />
                    </div>
                    {/* Only the live choice can be re-quoted (see `reviseQuote`).
                        Hidden, never disabled, without the permission. */}
                    {isLiveChoice && canUpdate ? (
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(shopCardActionClass, "px-3 text-primary hover:text-primary")}
                        disabled={isSelecting}
                        onClick={() => reviseQuote(entry)}
                      >
                        {isSelecting ? <Spinner /> : null}
                        Update quote
                      </Button>
                    ) : null}
                  </>
                }
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ActivityLoading() {
  return (
    <div className="flex justify-center py-10">
      <Spinner />
    </div>
  );
}

function ActivityEmpty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-label-tertiary">
      {children}
    </div>
  );
}
