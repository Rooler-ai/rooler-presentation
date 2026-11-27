"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";

import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import type { EditIssueDetailFormValues } from "@/shared/schemas";
import type { TriggerCallOwner, VoiceCallRead } from "@/entities/voice-assistant";

import type { IssueRead } from "../../../model/types";
import type { ShopPlaceRead, ShopSearchRead } from "../../../model/shop-types";
import { draftPinCoords, hasIssuePin } from "../../../lib/issue-edit-forms";
import {
  SHOP_SEARCH_NEEDS_LOCATION_MESSAGE,
  SHOP_SEARCH_UNAVAILABLE_MESSAGE,
  isMissingIssueLocationError,
  isPlaceViewed,
  isShopSearchUnavailableError,
  latestSelectedShopSearch,
} from "../../../lib/shop-search";
import {
  useIssueShopSearchesQuery,
  useSearchIssueShopsMutation,
  useSelectIssueShopMutation,
  useViewIssueShopMutation,
} from "../../../hooks/use-issue-shops";
import { useIssueCalls } from "../../../hooks/use-issue-calls";

/** What the map (main column, "Location" card) needs from the shop hunt. */
export interface IssueShopsMapState {
  /** The pin to draw: the DRAFT while editing, the saved one otherwise. */
  latitude: number | null;
  longitude: number | null;
  /** Results of the open search — memoized, the map keys its markers on identity. */
  places: ShopPlaceRead[];
  activePlaceId: string | null;
  /** The pick recorded on the search currently open, if it has one. */
  selectedPlaceId: string | null;
  /** Whether that pick is the issue's live choice. */
  isSelectionLive: boolean;
  /** Expands / collapses a result (pin or card); records the view once. Stable identity. */
  onActivate: (placeId: string) => void;
}

export interface IssueShopsState {
  issue: IssueRead;
  /** The page's single edit draft — read for the pin while `isEditing`. */
  form: UseFormReturn<EditIssueDetailFormValues>;
  isEditing: boolean;
  /** Memoized — the map keys its marker layer on this object's identity. */
  map: IssueShopsMapState;
  /** Whether the SAVED record has a pin. */
  hasSavedPin: boolean;

  /** Newest first. */
  searches: ShopSearchRead[];
  isLoadingSearches: boolean;
  activeSearch: ShopSearchRead | null;
  /** The search holding the issue's live choice, across ALL searches. */
  liveChoiceSearch: ShopSearchRead | null;
  /** Does the open search's own pick stand as the issue's choice? */
  isActiveSearchLiveChoice: boolean;
  /** `issue:update` — the permission behind Select / Update quote. */
  canUpdate: boolean;
  /** Can a pick made from the open search become the issue's choice (incl. RBAC)? */
  canSelectFromActiveSearch: boolean;

  // Search gate — one reason at a time, most actionable first.
  isPinDirty: boolean;
  isSearchUnavailable: boolean;
  canSearch: boolean;
  isSearching: boolean;
  search: (values: { query: string; radiusMiles: number | null }) => void;

  // Selecting.
  isSelecting: boolean;
  /** Opens the quote dialog for a place of the open search. */
  select: (place: ShopPlaceRead) => void;
  /**
   * Re-opens the quote dialog on the issue's live choice from the rail — the
   * same dialog and mutation as `select`, targeted at the search that holds
   * the pick rather than the open one.
   */
  reviseQuote: (entry: { search: ShopSearchRead; place: ShopPlaceRead }) => void;
  selectTarget: { searchUuid: string; place: ShopPlaceRead } | null;
  /** The search `selectTarget` came from — never re-targeted by history clicks. */
  targetSearch: ShopSearchRead | null;
  /** True when re-opening the already-selected place: the "revise the quote" case. */
  isRevisingSameShop: boolean;
  closeSelectDialog: () => void;
  confirmSelect: (values: { quotedPrice: string | null; quotedFor: string | null }) => void;

  // Calls — AI calls placed to this issue's shops through /agents/assistants.
  /** Newest first. */
  calls: VoiceCallRead[];
  isLoadingCalls: boolean;
  isCallsError: boolean;
  /** `voice:read` — gates the call history (same gate as Agents › Logs); Call buttons self-gate on `voice:call`. */
  canViewCalls: boolean;
  /** Normalized phone → shop, so a call card can name the shop it dialled. */
  shopByPlaceId: Map<string, ShopPlaceRead>;
  /** The owner every Call button on this page attaches to the triggered call. */
  callOwnerFor: (place: ShopPlaceRead) => TriggerCallOwner;
}

/**
 * "Where do we get this fixed?" — every piece of state behind the Google-Places
 * hunt anchored on the issue's own location.
 *
 * Lifted out of the shops column because two columns read it: the pins on the
 * map (main column, Location card) and the rows in the Repair shops column are
 * the same results cross-highlighted by one `activePlaceId`. The page calls this
 * once and hands the value to {@link IssueShopsProvider}; both columns consume
 * it through {@link useIssueShops}.
 *
 * Nothing here creates a work order: selecting a shop records the choice and
 * the quote on the search, and that is all it does.
 */
export function useIssueShopsState(
  issue: IssueRead,
  form: UseFormReturn<EditIssueDetailFormValues>,
  isEditing: boolean,
): IssueShopsState {
  const [activeSearchUuid, setActiveSearchUuid] = useState<string | null>(null);
  const [activePlaceId, setActivePlaceId] = useState<string | null>(null);
  /**
   * The select dialog carries the search its place came from. A place_id is
   * only valid against the search that returned it (the API 400s otherwise), so
   * switching history rows while the dialog is open must not re-target it.
   */
  const [selectTarget, setSelectTarget] = useState<{
    searchUuid: string;
    place: ShopPlaceRead;
  } | null>(null);
  /**
   * Latches once the backend reports a missing GOOGLE_MAPS_API_KEY: that is an
   * environment fault, so the whole feature says "unavailable" instead of
   * inviting retries that cannot work.
   */
  const [isSearchUnavailable, setIsSearchUnavailable] = useState(false);
  // Selecting a shop writes the issue's repair shop — `issue:update`.
  const canUpdate = useCan(PERMISSIONS.ISSUE_UPDATE);

  const { data: searches, isLoading } = useIssueShopSearchesQuery(issue.uuid);
  const searchMutation = useSearchIssueShopsMutation(issue.uuid);
  const viewMutation = useViewIssueShopMutation(issue.uuid);
  const selectMutation = useSelectIssueShopMutation(issue.uuid);

  const searchList = useMemo(() => searches ?? [], [searches]);
  const issueCalls = useIssueCalls(issue.uuid, searchList);
  /* Newest first from the hook — with nothing chosen, the newest search is what
     the dispatcher was last looking at. */
  const activeSearch = useMemo(
    () => searchList.find((search) => search.uuid === activeSearchUuid) ?? searchList[0] ?? null,
    [searchList, activeSearchUuid],
  );

  /* Memoized for the same reason as `handleActivate`: `?? []` would hand the
     map a fresh array on every render and rebuild every marker element. */
  const activeResults = useMemo(() => activeSearch?.results ?? [], [activeSearch]);

  const hasSavedPin = hasIssuePin(issue);
  const latitude = issue.latitude;
  const longitude = issue.longitude;
  const selectedPlaceId = activeSearch?.selected_place?.place_id ?? null;

  /* The issue's live choice, across ALL searches — an older search keeps its own
     `selected_place` forever, so "this row has one" is not the same question as
     "this is the shop we are going to". */
  const liveChoiceSearch = useMemo(() => latestSelectedShopSearch(searchList), [searchList]);
  /* Does the open search's own pick stand as the issue's choice? The map, the
     list and the rail must all answer this the same way, or the screen shows
     two shops as chosen at once. */
  const isActiveSearchLiveChoice = Boolean(
    activeSearch && liveChoiceSearch?.uuid === activeSearch.uuid,
  );

  /*
   * Can a pick made HERE become the issue's choice? Select writes only into its
   * own search, and the choice is the NEWEST search carrying one — so selecting
   * from a search older than the current choice records something that is
   * superseded the moment it lands. `searchList` is newest-first, so a lower
   * index is newer; with no choice anywhere yet, any search can make one.
   */
  const canSelectFromActiveSearch = useMemo(() => {
    if (!activeSearch || !canUpdate) return false;
    if (!liveChoiceSearch) return true;
    const activeIndex = searchList.findIndex((search) => search.uuid === activeSearch.uuid);
    const liveIndex = searchList.findIndex((search) => search.uuid === liveChoiceSearch.uuid);
    return activeIndex !== -1 && liveIndex !== -1 && activeIndex <= liveIndex;
  }, [searchList, activeSearch, liveChoiceSearch, canUpdate]);

  /*
   * The map follows the DRAFT pin while editing, so the marker lands as the
   * operator picks an address. This watch is what makes that live — and it also
   * re-renders `IssuePinField`, which reads longitude through `getValues` and
   * therefore never subscribes on its own.
   */
  const [draftLatitude, draftLongitude] = useWatch({
    control: form.control,
    name: ["latitude", "longitude"],
  });
  const draftPin = isEditing ? draftPinCoords(draftLatitude ?? "", draftLongitude ?? "") : null;

  /*
   * Search runs against the SAVED coordinates, never the draft — so a pin the
   * operator has moved but not committed disables the box rather than quietly
   * searching the old spot. `?? null` on both sides so an absent draft half and
   * an absent stored half compare equal instead of `undefined !== null`.
   */
  const isPinDirty =
    isEditing &&
    ((draftPin?.latitude ?? null) !== (latitude ?? null) ||
      (draftPin?.longitude ?? null) !== (longitude ?? null));
  const canSearch = hasSavedPin && !isSearchUnavailable && !isPinDirty;

  /* Read mode shows the stored pin; edit mode shows the draft, including the
     empty draft of a pin the operator just cleared. */
  const mapLatitude = isEditing ? (draftPin?.latitude ?? null) : (latitude ?? null);
  const mapLongitude = isEditing ? (draftPin?.longitude ?? null) : (longitude ?? null);

  const searchShops = searchMutation.mutate;
  const search = useCallback(
    ({ query, radiusMiles }: { query: string; radiusMiles: number | null }) => {
      searchShops(
        { query, radius_miles: radiusMiles },
        {
          onSuccess: (created) => {
            setActiveSearchUuid(created.uuid);
            setActivePlaceId(null);
          },
          onError: (error) => {
            if (isShopSearchUnavailableError(error)) {
              setIsSearchUnavailable(true);
              showErrorToast(SHOP_SEARCH_UNAVAILABLE_MESSAGE);
              return;
            }
            if (isMissingIssueLocationError(error)) {
              // Only reachable if the pin was cleared elsewhere after this page
              // rendered — the gate above covers the normal case.
              showErrorToast(SHOP_SEARCH_NEEDS_LOCATION_MESSAGE);
              return;
            }
            showErrorToast(getApiErrorMessage(error, "Shop search failed"));
          },
        },
      );
    },
    [searchShops],
  );

  /*
   * `useCallback` is load-bearing, not decoration: this handler is baked into
   * the map's marker nodes, and `IssueMap` memoizes its `points` on that
   * array's identity. A handler rebuilt every render would rebuild the points
   * and re-animate the camera continuously — and edit mode's pin watch above
   * raises the render count, so this matters more here than it did on the tab.
   */
  const viewShop = viewMutation.mutate;
  const handleActivate = useCallback(
    (placeId: string) => {
      if (!activeSearch) return;
      const isOpening = placeId !== activePlaceId;
      setActivePlaceId(isOpening ? placeId : null);
      // Opening a result is what counts as looking at it — that trail is the
      // record of how the shop was chosen. Already-viewed places are not re-sent,
      // and the call is scoped to the search the place actually came from.
      // The view endpoint writes the search row, so it wants `issue:update`
      // too: a read-only viewer still expands the card, just without leaving a
      // trail (and without a 403 toast for a purely read action).
      if (isOpening && canUpdate && !isPlaceViewed(activeSearch, placeId)) {
        viewShop(
          { searchUuid: activeSearch.uuid, placeId },
          {
            onError: (error) =>
              showErrorToast(getApiErrorMessage(error, "Failed to record the shop view")),
          },
        );
      }
    },
    [activeSearch, activePlaceId, canUpdate, viewShop],
  );

  const select = useCallback(
    (place: ShopPlaceRead) => {
      // The list hides the affordance on a superseded search; this is the guard
      // behind it, so a pick that could never become current cannot be sent.
      if (!activeSearch || !place.place_id || !canSelectFromActiveSearch) return;
      setSelectTarget({ searchUuid: activeSearch.uuid, place });
    },
    [activeSearch, canSelectFromActiveSearch],
  );

  const reviseQuote = useCallback(
    ({ search: entrySearch, place }: { search: ShopSearchRead; place: ShopPlaceRead }) => {
      // Only the live choice can be re-quoted: select writes into its own
      // search row, so a superseded pick would be overtaken the moment it
      // landed. The rail hides the button; this is the guard behind it.
      if (!canUpdate || !place.place_id || liveChoiceSearch?.uuid !== entrySearch.uuid) return;
      setSelectTarget({ searchUuid: entrySearch.uuid, place });
    },
    [canUpdate, liveChoiceSearch],
  );

  const targetSearch = selectTarget
    ? (searchList.find((s) => s.uuid === selectTarget.searchUuid) ?? null)
    : null;

  // The quote belongs to the shop it was spoken for, not to the search row that
  // happens to store it. Seed the dialog ONLY when re-opening the place that is
  // already selected — i.e. the "revise the quote" case. Picking a different
  // shop from the same search starts blank, or the previous shop's price would
  // ride across and be saved as though this shop had quoted it.
  const isRevisingSameShop =
    Boolean(selectTarget?.place.place_id) &&
    targetSearch?.selected_place?.place_id === selectTarget?.place.place_id;

  const selectShop = selectMutation.mutate;
  const confirmSelect = useCallback(
    ({ quotedPrice, quotedFor }: { quotedPrice: string | null; quotedFor: string | null }) => {
      if (!selectTarget?.place.place_id) return;
      selectShop(
        {
          searchUuid: selectTarget.searchUuid,
          placeId: selectTarget.place.place_id,
          // Both fields always travel: select replaces the quote wholesale.
          quotedPrice,
          quotedFor,
        },
        {
          onSuccess: () => {
            setSelectTarget(null);
            // Selecting also marks the place viewed server-side — no view call.
            showSuccessToast(isRevisingSameShop ? "Quote updated" : "Repair shop selected");
          },
          onError: (error) =>
            showErrorToast(
              getApiErrorMessage(
                error,
                isRevisingSameShop ? "Failed to update the quote" : "Failed to select the shop",
              ),
            ),
        },
      );
    },
    [selectTarget, isRevisingSameShop, selectShop],
  );

  const closeSelectDialog = useCallback(() => setSelectTarget(null), []);

  /* Issues carry no numeric id, so the call is tied to the record through
     `metadata` — enough to find it in Logs and, once the backend echoes it,
     to narrow the "Calls made" tab to this issue alone. */
  const issueUuid = issue.uuid;
  const issueNumber = issue.issue_number ?? null;
  const callOwnerFor = useCallback(
    (place: ShopPlaceRead): TriggerCallOwner => ({
      owner_type: "issue",
      owner_uuid: issueUuid,
      metadata: {
        issue_uuid: issueUuid,
        issue_number: issueNumber,
        place_id: place.place_id ?? null,
        shop_name: place.name ?? null,
      },
    }),
    [issueUuid, issueNumber],
  );

  /* Memoized so the map's marker layer (which keys on `places` / `onActivate`
     identity) does not see a new object every render. */
  const map = useMemo<IssueShopsMapState>(
    () => ({
      latitude: mapLatitude,
      longitude: mapLongitude,
      places: activeResults,
      activePlaceId,
      selectedPlaceId,
      isSelectionLive: isActiveSearchLiveChoice,
      onActivate: handleActivate,
    }),
    [
      mapLatitude,
      mapLongitude,
      activeResults,
      activePlaceId,
      selectedPlaceId,
      isActiveSearchLiveChoice,
      handleActivate,
    ],
  );

  const isSearching = searchMutation.isPending;
  const isSelecting = selectMutation.isPending;

  /* One stable value object per meaningful change: every consumer (the shops
     column, the rail's activity block) re-renders on the context identity, and
     edit mode's pin watch above re-runs this hook on each keystroke. */
  return useMemo<IssueShopsState>(
    () => ({
      issue,
      form,
      isEditing,
      map,
      hasSavedPin,
      searches: searchList,
      isLoadingSearches: isLoading,
      activeSearch,
      liveChoiceSearch,
      isActiveSearchLiveChoice,
      canUpdate,
      canSelectFromActiveSearch,
      isPinDirty,
      isSearchUnavailable,
      canSearch,
      isSearching,
      search,
      isSelecting,
      select,
      reviseQuote,
      selectTarget,
      targetSearch,
      isRevisingSameShop,
      closeSelectDialog,
      confirmSelect,
      calls: issueCalls.calls,
      isLoadingCalls: issueCalls.isLoading,
      isCallsError: issueCalls.isError,
      canViewCalls: issueCalls.canViewCalls,
      shopByPlaceId: issueCalls.shopByPlaceId,
      callOwnerFor,
    }),
    [
      issue,
      form,
      isEditing,
      map,
      hasSavedPin,
      searchList,
      isLoading,
      activeSearch,
      liveChoiceSearch,
      isActiveSearchLiveChoice,
      canUpdate,
      canSelectFromActiveSearch,
      isPinDirty,
      isSearchUnavailable,
      canSearch,
      isSearching,
      search,
      isSelecting,
      select,
      reviseQuote,
      selectTarget,
      targetSearch,
      isRevisingSameShop,
      closeSelectDialog,
      confirmSelect,
      issueCalls,
      callOwnerFor,
    ],
  );
}

const IssueShopsContext = createContext<IssueShopsState | null>(null);

export function IssueShopsProvider({
  value,
  children,
}: {
  value: IssueShopsState;
  children: ReactNode;
}) {
  return <IssueShopsContext.Provider value={value}>{children}</IssueShopsContext.Provider>;
}

/** The shop-hunt state — for the Location map and the Repair shops column. */
export function useIssueShops(): IssueShopsState {
  const value = useContext(IssueShopsContext);
  if (!value) {
    throw new Error("useIssueShops must be used inside <IssueShopsProvider>");
  }
  return value;
}
