"use client";

import { Spinner } from "@/shared/ui/components/spinner";
import { IconAlertTriangle, IconMarkerPin01, IconSearchLg } from "@/shared/ui/icons";

import {
  SHOP_SEARCH_NEEDS_LOCATION_MESSAGE,
  SHOP_SEARCH_PIN_UNSAVED_MESSAGE,
  SHOP_SEARCH_UNAVAILABLE_MESSAGE,
} from "../../../lib/shop-search";
import { useIssueShops } from "./issue-shops-context";
import { ShopSearchForm } from "./shop-search-form";
import { ShopResultsList } from "./shop-results-list";
import { SelectShopDialog } from "./select-shop-dialog";

/**
 * The "Repair shops" column (Figma 3267:71939): search card and the result
 * cards of the latest search. Reads everything from
 * {@link useIssueShops} — the map that shares this state lives in the main
 * column's Location card.
 *
 * It stays interactive in edit mode too: search / view / select commit
 * immediately and irreversibly server-side, so putting them behind Cancel
 * would lie about what Cancel undoes. Only the pin-dirty gate changes.
 *
 * Nothing here creates a work order: selecting a shop records the choice and
 * the quote on the search, and that is all it does. The copy must not suggest
 * otherwise.
 */
export function IssueShopsPanel() {
  const shops = useIssueShops();
  const { activeSearch } = shops;

  return (
    // At `xl` the column is pinned to the viewport and the RESULT LIST is the
    // one thing that scrolls — a Google search returns up to 20 cards, and
    // walking them must not scroll the map and the rail off screen. Height =
    // viewport minus the 65px topbar (`widgets/app-topbar/ui/app-topbar.tsx`):
    // TenantShell's scroller starts right under the topbar and the page frame
    // cancels its padding, so `top-0` there IS the topbar's bottom edge.
    // `self-start` keeps the row's stretch from overriding the height (a
    // stretched sticky element has nothing to stick against). Below `xl` the
    // column stacks and the page scrolls as a whole.
    <section className="flex w-full shrink-0 flex-col gap-2 bg-surface p-4 xl:sticky xl:top-0 xl:h-[calc(100svh-65px)] xl:w-[412px] xl:self-start">
      {/* Carries the name of the tab this column replaced — the phrase "repair
          shops" survives nowhere else above the rail's read-out. */}
      <h2 className="text-lg/6 font-semibold text-label">Repair shops</h2>

      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <ShopSearchForm
          canSearch={shops.canSearch}
          isSearching={shops.isSearching}
          onSearch={shops.search}
        />

        {/* A missing Google key is an environment fault the operator cannot
            fix from here — it always shows, whatever the pin is doing. */}
        {shops.isSearchUnavailable ? (
          <p className="flex items-center gap-2 text-sm text-label-secondary">
            <IconAlertTriangle className="size-4 shrink-0 text-accent-orange" aria-hidden="true" />
            {SHOP_SEARCH_UNAVAILABLE_MESSAGE}
          </p>
        ) : null}

        {/* Pin reasons one at a time, the most actionable first: once a draft
            pin exists, "save it" is what to do, not "set one". */}
        {shops.isPinDirty ? (
          <p className="flex items-center gap-2 text-sm text-label-secondary">
            <IconMarkerPin01 className="size-4 shrink-0 text-label-tertiary" aria-hidden="true" />
            {SHOP_SEARCH_PIN_UNSAVED_MESSAGE}
          </p>
        ) : !shops.hasSavedPin ? (
          <p className="flex items-center gap-2 text-sm text-label-secondary">
            <IconMarkerPin01 className="size-4 shrink-0 text-label-tertiary" aria-hidden="true" />
            {SHOP_SEARCH_NEEDS_LOCATION_MESSAGE}
          </p>
        ) : null}

        {/* The column's only scroller (see the section note); `-mx-4 px-4`
            lets the cards' shadows/borders reach the padding instead of
            being clipped at the scroller's edge. */}
        <div className="-mx-4 flex min-h-0 flex-1 flex-col overflow-y-auto px-4">
          {shops.isLoadingSearches ? (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          ) : activeSearch ? (
            <ShopResultsList
              search={activeSearch}
              isLiveChoice={shops.isActiveSearchLiveChoice}
              canSelect={shops.canSelectFromActiveSearch}
              canUpdate={shops.canUpdate}
              activePlaceId={shops.map.activePlaceId}
              onActivate={shops.map.onActivate}
              onSelect={shops.select}
              isSelecting={shops.isSelecting}
              callOwnerFor={shops.callOwnerFor}
              /* The distance measures from the SAVED pin — the same anchor the
                 results were searched around. Never the draft. */
              issueLatitude={shops.issue.latitude}
              issueLongitude={shops.issue.longitude}
            />
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-12 text-center">
              <IconSearchLg className="size-5 text-label-tertiary" aria-hidden="true" />
              <p className="text-sm font-medium text-label">No shop searches yet</p>
              <p className="text-sm text-label-tertiary">
                Search for a repair shop near this issue, have an assistant call the ones that look
                right, and record the quote on the one you pick.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mounted here, not inside a result row: rows re-render / unmount as the
          active search changes, and the dialog must outlive them. */}
      <SelectShopDialog
        open={Boolean(shops.selectTarget)}
        onOpenChange={(open) => {
          if (!open) shops.closeSelectDialog();
        }}
        place={shops.selectTarget?.place ?? null}
        owner={shops.selectTarget ? shops.callOwnerFor(shops.selectTarget.place) : null}
        currentQuotedPrice={
          shops.isRevisingSameShop ? (shops.targetSearch?.quoted_price ?? null) : null
        }
        currentQuotedFor={
          shops.isRevisingSameShop ? (shops.targetSearch?.quoted_for ?? null) : null
        }
        isReplacing={Boolean(shops.targetSearch?.selected_place) && !shops.isRevisingSameShop}
        isSaving={shops.isSelecting}
        onConfirm={shops.confirmSelect}
      />
    </section>
  );
}
