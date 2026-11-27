/**
 * Gross Board Store
 *
 * Zustand store for managing gross board data.
 * Handles fetching, storing, and updating dispatcher groups with driver events.
 *
 * Features:
 * - Store gross board data grouped by dispatcher
 * - Real-time updates from WebSocket events
 * - Type-safe actions for updating specific events
 * - No persistence (fresh data on each session)
 */

import { create } from "zustand";
import { grossBoardsGetGrossBoards } from "@/shared/api/generated/gross-boards/gross-boards";
import type {
  GrossBoardDispatcherGroup,
  GrossBoardDriverWithEvents,
  GrossBoardEvent,
  ListGrossBoardParams,
  ListGrossBoardResponse,
  GrossBoardSettings,
  UpdateGrossBoardSettingsRequest,
} from "../types";
import { breadcrumb, getApiErrorMessage, logger } from "@/shared/lib";
import { getCompanyChoiceRequired } from "@/shared/lib/errors";
import { getGrossBoardSettings, putGrossBoardSettings } from "../../api/gross-board-settings";
import { grossBoardGroupKey } from "../../lib/group-identity";
import {
  loadPersistedDispatcherFilter,
  loadPersistedTeamFilter,
  saveDispatcherFilter,
  saveTeamFilter,
} from "../../lib/dispatcher-filter-storage";

const grossBoardApi = {
  listGrossBoard: (params: ListGrossBoardParams) =>
    grossBoardsGetGrossBoards(params as never) as unknown as Promise<ListGrossBoardResponse>,
};

/** Settings map key: a company uuid, lower-cased (the URL and the API may differ in case). */
const companyKey = (uuid: string): string => uuid.toLowerCase();

/**
 * Gross Board Store State
 */
interface GrossBoardState {
  // Data
  dispatcherGroups: GrossBoardDispatcherGroup[];
  total: number;
  page: number;
  limit: number;
  pages: number;

  // Current filters
  currentFilters: {
    start_date?: string;
    end_date?: string;
    dispatcher_uuids?: string[];
    team_uuids?: string[];
    driver_uuid?: string | string[];
    load_number?: string;
  } | null;

  // Filtering (persisted in localStorage). Two halves of one "who dispatches"
  // filter: a load is worked by a person XOR a team, and the endpoint ORs them.
  selectedDispatcherUuids: string[];
  selectedTeamUuids: string[];

  // UI state
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;

  // Computed
  hasNext: boolean;

  // Settings — kept per company on the backend. `settingsByCompany` caches
  // each company's (`null` = never saved); `settings` is the one the board
  // currently shows, `settingsCompanyUuid`'s, so two companies' targets never
  // mix when the target changes.
  settings: GrossBoardSettings | null;
  settingsCompanyUuid: string | null;
  settingsByCompany: Record<string, GrossBoardSettings | null>;
  isLoadingSettings: boolean;

  // Actions - Data Management
  fetchGrossBoard: (params: ListGrossBoardParams) => Promise<ListGrossBoardResponse>;
  loadMoreGrossBoard: () => Promise<void>;
  refreshGrossBoard: () => Promise<void>;
  setGrossBoardData: (data: ListGrossBoardResponse) => void;

  // Actions - Dispatcher Filter
  setSelectedDispatcherUuids: (uuids: string[]) => void;
  setSelectedTeamUuids: (uuids: string[]) => void;
  /** Clears BOTH halves — dispatchers and teams. */
  clearDispatcherFilter: () => void;

  // Actions - Settings
  /**
   * Load one company's targets into `settings`. Pass `useTargetCompanyUuid()`:
   * a uuid → that company's; `null` (several companies, none chosen) → no
   * targets, no request. Omitted (legacy callers) → the backend's one selected
   * company; its "choose one company" 422 resolves to `null` instead of throwing.
   */
  fetchSettings: (companyUuid?: string | null) => Promise<GrossBoardSettings | null>;
  /** Create or replace one company's targets (`companyUuid` as in `fetchSettings`). */
  saveSettings: (
    data: UpdateGrossBoardSettingsRequest,
    companyUuid?: string | null,
  ) => Promise<GrossBoardSettings>;

  // Actions - Event CRUD
  addEvent: (event: GrossBoardEvent) => void;
  updateEvent: (event_uuid: string, updates: Partial<GrossBoardEvent>) => void;
  removeEvent: (event_uuid: string) => void;

  // Actions - Helpers
  getEventById: (event_uuid: string) => GrossBoardEvent | null;
  getEventsByDriver: (driver_uuid: string) => GrossBoardEvent[];
  getEventsByDispatcher: (dispatcher_uuid: string) => GrossBoardEvent[];
  getDriverEvents: (driver_uuid: string) => GrossBoardDriverWithEvents | null;

  // Actions - State Management
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
  reset: () => void;
}

/**
 * Initial state
 */
const initialState = {
  dispatcherGroups: [],
  total: 0,
  page: 1,
  limit: 50,
  pages: 0,
  currentFilters: null,
  selectedDispatcherUuids: loadPersistedDispatcherFilter(),
  selectedTeamUuids: loadPersistedTeamFilter(),
  isLoading: false,
  isLoadingMore: false,
  error: null,
  hasNext: false,
  settings: null,
  settingsCompanyUuid: null,
  settingsByCompany: {},
  isLoadingSettings: false,
};

/**
 * Gross Board Store
 *
 * @example
 * ```tsx
 * const { dispatcherGroups, fetchGrossBoard, addEvent } = useGrossBoardStore();
 *
 * // Fetch gross board data for a week
 * useEffect(() => {
 *   fetchGrossBoard({
 *     start_date: '2025-11-17',
 *     end_date: '2025-11-23',
 *   });
 * }, []);
 *
 * // Add event optimistically
 * const handleEventCreated = (event: GrossBoardEvent) => {
 *   addEvent(event);
 * };
 * ```
 */
export const useGrossBoardStore = create<GrossBoardState>((set, get) => ({
  ...initialState,

  /**
   * Fetch gross board data from API
   */
  fetchGrossBoard: async (params: ListGrossBoardParams) => {
    try {
      set({ isLoading: true, error: null });

      const state = get();

      // Build request params with dispatcher filter if selected
      const requestParams: ListGrossBoardParams = {
        ...params,
      };

      // Apply dispatcher filter if any are selected
      if (state.selectedDispatcherUuids.length > 0) {
        requestParams.dispatcher_uuid = state.selectedDispatcherUuids;
      }
      if (state.selectedTeamUuids.length > 0) {
        requestParams.team_uuid = state.selectedTeamUuids;
      }

      const response = await grossBoardApi.listGrossBoard(requestParams);

      set({
        dispatcherGroups: response.items,
        total: response.total,
        page: response.page,
        limit: response.limit,
        pages: response.pages,
        hasNext: response.page < response.pages,
        currentFilters: {
          ...(params.start_date && { start_date: params.start_date }),
          ...(params.end_date && { end_date: params.end_date }),
          dispatcher_uuids: Array.isArray(requestParams.dispatcher_uuid)
            ? requestParams.dispatcher_uuid
            : requestParams.dispatcher_uuid
              ? [requestParams.dispatcher_uuid]
              : undefined,
          team_uuids: requestParams.team_uuid,
          driver_uuid: params.driver_uuid,
          load_number: params.load_number,
        },
        isLoading: false,
      });

      return response;
    } catch (error: unknown) {
      // Plain apiClient call (no TanStack cache): the interceptor reports >=500 / network
      // and marks expected statuses; this is the only report for a 400 or a local throw.
      logger.captureException(error, { source: "gross-board/fetch" });
      set({
        isLoading: false,
        error: getApiErrorMessage(error, "Failed to load gross board data"),
      });
      throw error;
    }
  },

  /**
   * Refresh gross board using current filters
   * Note: This re-reads selectedDispatcherUuids from state to apply current filter
   */
  refreshGrossBoard: async () => {
    const { currentFilters } = get();

    if (!currentFilters) {
      // Nothing has been fetched yet (fresh session / just reset) — there is nothing to
      // refresh; the board fetches itself on mount. Not an error state (F055).
      breadcrumb("gross-board", "refresh skipped — no filters yet");
      return;
    }

    // Only pass date filters - fetchGrossBoard will read selectedDispatcherUuids from state
    const params: ListGrossBoardParams = {
      ...(currentFilters.start_date && { start_date: currentFilters.start_date }),
      ...(currentFilters.end_date && { end_date: currentFilters.end_date }),
      ...(currentFilters.driver_uuid && { driver_uuid: currentFilters.driver_uuid }),
      ...(currentFilters.load_number && { load_number: currentFilters.load_number }),
    };

    await get().fetchGrossBoard(params);
  },

  /**
   * Load more gross board data (pagination)
   */
  loadMoreGrossBoard: async () => {
    const {
      currentFilters,
      page,
      pages,
      isLoadingMore,
      dispatcherGroups,
      selectedDispatcherUuids,
      selectedTeamUuids,
    } = get();

    if (!currentFilters || isLoadingMore || page >= pages) {
      return;
    }

    try {
      set({ isLoadingMore: true, error: null });

      const nextPage = page + 1;

      // Build request params
      const requestParams: ListGrossBoardParams = {
        ...(currentFilters.start_date && { start_date: currentFilters.start_date }),
        ...(currentFilters.end_date && { end_date: currentFilters.end_date }),
        page: nextPage,
        ...(currentFilters.driver_uuid && { driver_uuid: currentFilters.driver_uuid }),
        ...(currentFilters.load_number && { load_number: currentFilters.load_number }),
      };

      // Apply dispatcher filter if any are selected
      if (selectedDispatcherUuids.length > 0) {
        requestParams.dispatcher_uuid = selectedDispatcherUuids;
      }
      if (selectedTeamUuids.length > 0) {
        requestParams.team_uuid = selectedTeamUuids;
      }

      const response = await grossBoardApi.listGrossBoard(requestParams);

      // Merge new groups with existing ones, keyed by the group's owner — a
      // dispatcher OR a team; the legacy `dispatcher` block cannot tell teams apart.
      const existingDispatcherMap = new Map(
        dispatcherGroups.map((group) => [grossBoardGroupKey(group), group]),
      );

      response.items.forEach((newGroup) => {
        const dispatcherKey = grossBoardGroupKey(newGroup);
        const existing = existingDispatcherMap.get(dispatcherKey);

        if (existing) {
          // Merge drivers from the new group into existing
          const existingDriverIds = new Set(existing.drivers.map((d) => d.driver.uuid));
          const newDrivers = newGroup.drivers.filter((d) => !existingDriverIds.has(d.driver.uuid));
          existing.drivers = [...existing.drivers, ...newDrivers];
          // Update totals
          existing.total_revenue = newGroup.total_revenue;
          existing.total_miles = newGroup.total_miles;
          existing.rpm = newGroup.rpm;
        } else {
          // Add new dispatcher group
          existingDispatcherMap.set(dispatcherKey, newGroup);
        }
      });

      set({
        dispatcherGroups: Array.from(existingDispatcherMap.values()),
        page: response.page,
        pages: response.pages,
        total: response.total,
        hasNext: response.page < response.pages,
        isLoadingMore: false,
      });
    } catch (error: unknown) {
      // Same as fetchGrossBoard: a raw apiClient call, so the 400 case is reported here.
      logger.captureException(error, { source: "gross-board/load-more" });
      set({ isLoadingMore: false, error: getApiErrorMessage(error, "Failed to load more data") });
    }
  },

  /**
   * Set gross board data directly
   */
  setGrossBoardData: (data: ListGrossBoardResponse) => {
    set({
      dispatcherGroups: data.items,
      total: data.total,
      page: data.page,
      limit: data.limit,
      pages: data.pages,
    });
  },

  /**
   * Dispatcher filter management
   */
  setSelectedDispatcherUuids: (uuids: string[]) => {
    saveDispatcherFilter(uuids);
    set({ selectedDispatcherUuids: uuids });
    // Auto-refetch when filter changes. The fetch already reported the failure and put
    // it in `error` (rendered by the board); the catch only keeps the rejection handled.
    void get()
      .refreshGrossBoard()
      .catch((error) => logger.captureException(error, { source: "gross-board/filter" }));
  },

  setSelectedTeamUuids: (uuids: string[]) => {
    saveTeamFilter(uuids);
    set({ selectedTeamUuids: uuids });
    void get()
      .refreshGrossBoard()
      .catch((error) => logger.captureException(error, { source: "gross-board/filter" }));
  },

  clearDispatcherFilter: () => {
    saveDispatcherFilter([]);
    saveTeamFilter([]);
    set({ selectedDispatcherUuids: [], selectedTeamUuids: [] });
    // Auto-refetch to show all dispatchers (see setSelectedDispatcherUuids for the catch).
    void get()
      .refreshGrossBoard()
      .catch((error) => logger.captureException(error, { source: "gross-board/filter" }));
  },

  fetchSettings: async (companyUuid) => {
    if (companyUuid === null) {
      // Several companies and none chosen: whose targets would they be?
      set({ settings: null, settingsCompanyUuid: null });
      return null;
    }
    const key = companyUuid ? companyKey(companyUuid) : null;
    // Switch to the cached targets of the new company at once (or none) —
    // never keep showing the previous company's while the request runs.
    if (key) {
      set({
        settingsCompanyUuid: key,
        settings: get().settingsByCompany[key] ?? null,
        isLoadingSettings: true,
      });
    } else {
      set({ isLoadingSettings: true });
    }
    try {
      const settings = await getGrossBoardSettings(key ?? undefined);
      const owner = key ?? (settings?.company?.uuid ? companyKey(settings.company.uuid) : null);
      set((state) => ({
        isLoadingSettings: false,
        settingsByCompany: owner
          ? { ...state.settingsByCompany, [owner]: settings }
          : state.settingsByCompany,
        // A later call for another company wins; this answer only fills the cache.
        ...(key === null || state.settingsCompanyUuid === key
          ? { settings, settingsCompanyUuid: owner }
          : {}),
      }));
      return settings;
    } catch (error: unknown) {
      set({ isLoadingSettings: false });
      if (key === null && getCompanyChoiceRequired(error)) {
        set({ settings: null, settingsCompanyUuid: null });
        return null;
      }
      throw error;
    }
  },

  saveSettings: async (data, companyUuid) => {
    const key = companyUuid ? companyKey(companyUuid) : null;
    set({ isLoadingSettings: true });
    try {
      const settings = await putGrossBoardSettings(data, key ?? undefined);
      const owner = key ?? (settings.company?.uuid ? companyKey(settings.company.uuid) : null);
      set((state) => ({
        isLoadingSettings: false,
        settingsByCompany: owner
          ? { ...state.settingsByCompany, [owner]: settings }
          : state.settingsByCompany,
        ...(owner === null || state.settingsCompanyUuid === owner
          ? { settings, settingsCompanyUuid: owner }
          : {}),
      }));
      return settings;
    } catch (error: unknown) {
      set({ isLoadingSettings: false });
      throw error;
    }
  },

  /**
   * Add a new event to the store
   * Finds the correct driver and adds the event optimistically
   */
  addEvent: (event: GrossBoardEvent) => {
    const { dispatcherGroups } = get();

    const updatedGroups = dispatcherGroups.map((group) => ({
      ...group,
      drivers: group.drivers.map((driverWithEvents) => {
        // Check if this event belongs to this driver
        if (
          driverWithEvents.driver.uuid === event.primary_driver_uuid ||
          driverWithEvents.driver.uuid === event.secondary_driver_uuid
        ) {
          return {
            ...driverWithEvents,
            events: [...driverWithEvents.events, event],
            // Update metrics if event has rate/miles
            total_revenue: driverWithEvents.total_revenue + (event.rate || 0),
            total_miles: driverWithEvents.total_miles + (event.miles || 0),
            rpm:
              event.miles && event.miles > 0
                ? (driverWithEvents.total_revenue + (event.rate || 0)) /
                  (driverWithEvents.total_miles + event.miles)
                : driverWithEvents.rpm,
          };
        }
        return driverWithEvents;
      }),
    }));

    // Recalculate dispatcher totals
    const finalGroups = updatedGroups.map((group) => {
      const totalRevenue = group.drivers.reduce((sum, d) => sum + d.total_revenue, 0);
      const totalMiles = group.drivers.reduce((sum, d) => sum + d.total_miles, 0);
      const rpm = totalMiles > 0 ? totalRevenue / totalMiles : 0;

      return {
        ...group,
        total_revenue: totalRevenue,
        total_miles: totalMiles,
        rpm,
      };
    });

    set({ dispatcherGroups: finalGroups });
  },

  /**
   * Update an event in the store
   */
  updateEvent: (event_uuid: string, updates: Partial<GrossBoardEvent>) => {
    const { dispatcherGroups } = get();

    const updatedGroups = dispatcherGroups.map((group) => ({
      ...group,
      drivers: group.drivers.map((driverWithEvents) => ({
        ...driverWithEvents,
        events: driverWithEvents.events.map((event) =>
          event.uuid === event_uuid ? { ...event, ...updates } : event,
        ),
      })),
    }));

    set({ dispatcherGroups: updatedGroups });
  },

  /**
   * Remove an event from the store
   */
  removeEvent: (event_uuid: string) => {
    const { dispatcherGroups } = get();

    const updatedGroups = dispatcherGroups.map((group) => ({
      ...group,
      drivers: group.drivers.map((driverWithEvents) => {
        const removedEvent = driverWithEvents.events.find((e) => e.uuid === event_uuid);

        return {
          ...driverWithEvents,
          events: driverWithEvents.events.filter((event) => event.uuid !== event_uuid),
          // Update metrics if event had rate/miles
          total_revenue: removedEvent?.rate
            ? driverWithEvents.total_revenue - removedEvent.rate
            : driverWithEvents.total_revenue,
          total_miles: removedEvent?.miles
            ? driverWithEvents.total_miles - removedEvent.miles
            : driverWithEvents.total_miles,
        };
      }),
    }));

    // Recalculate dispatcher totals
    const finalGroups = updatedGroups.map((group) => {
      const totalRevenue = group.drivers.reduce((sum, d) => sum + d.total_revenue, 0);
      const totalMiles = group.drivers.reduce((sum, d) => sum + d.total_miles, 0);
      const rpm = totalMiles > 0 ? totalRevenue / totalMiles : 0;

      return {
        ...group,
        total_revenue: totalRevenue,
        total_miles: totalMiles,
        rpm,
      };
    });

    set({ dispatcherGroups: finalGroups });
  },

  /**
   * Get event by UUID
   */
  getEventById: (event_uuid: string) => {
    const { dispatcherGroups } = get();

    for (const group of dispatcherGroups) {
      for (const driverWithEvents of group.drivers) {
        const event = driverWithEvents.events.find((e) => e.uuid === event_uuid);
        if (event) return event;
      }
    }

    return null;
  },

  /**
   * Get all events for a driver
   */
  getEventsByDriver: (driver_uuid: string) => {
    const { dispatcherGroups } = get();

    for (const group of dispatcherGroups) {
      const driverWithEvents = group.drivers.find((d) => d.driver.uuid === driver_uuid);
      if (driverWithEvents) return driverWithEvents.events;
    }

    return [];
  },

  /**
   * Get all events for a dispatcher
   */
  getEventsByDispatcher: (dispatcher_uuid: string) => {
    const { dispatcherGroups } = get();
    const group = dispatcherGroups.find((g) => g.dispatcher.uuid === dispatcher_uuid);

    if (!group) return [];

    return group.drivers.flatMap((d) => d.events);
  },

  /**
   * Get driver with events
   */
  getDriverEvents: (driver_uuid: string) => {
    const { dispatcherGroups } = get();

    for (const group of dispatcherGroups) {
      const driverWithEvents = group.drivers.find((d) => d.driver.uuid === driver_uuid);
      if (driverWithEvents) return driverWithEvents;
    }

    return null;
  },

  /**
   * Set loading state
   */
  setLoading: (isLoading: boolean) => {
    set({ isLoading });
  },

  /**
   * Set error message
   */
  setError: (error: string | null) => {
    set({ error });
  },

  /**
   * Clear error message
   */
  clearError: () => {
    set({ error: null });
  },

  /**
   * Reset store to initial state
   */
  reset: () => {
    set(initialState);
  },
}));
