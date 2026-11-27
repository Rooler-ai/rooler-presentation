"use client";

import { useRef, type RefObject } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

import { cn } from "@/shared/lib/cn";
import { CompactErrorFallback, SearchField } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { QueryQuickFilter, type FilterRule, type QueryConfig } from "@/shared/ui/query-filters";

import { DISPATCHER_FILTER_FIELD } from "../lib";
import type { FleetVehicle } from "../model";
import { FleetVehicleCard } from "./fleet-vehicle-card";

// A card is 122px (Figma 5184:88521); the virtualizer measures the real one.
const CARD_HEIGHT_ESTIMATE = 122;

export interface FleetVehicleListPanelProps {
  /** The units to list — already searched and filtered by the page. */
  vehicles: FleetVehicle[];
  /** First load in flight: skeleton cards instead of the list. */
  isLoading: boolean;
  /** The last fetch failed. Shown above whatever list is still cached. */
  isError: boolean;
  onRetry: () => void;
  /** The whole fleet's size: tells "no units yet" from "nothing matches". */
  totalCount: number;
  search: string;
  onSearchChange: (value: string) => void;
  filterConfig: QueryConfig;
  rules: FilterRule[];
  onRulesChange: (rules: FilterRule[]) => void;
  onSelect: (uuid: string) => void;
  /**
   * Where the list was scrolled. The panel unmounts while a truck is open, and
   * this puts the list back where the user left it.
   */
  scrollOffsetRef: RefObject<number>;
  className?: string;
}

/**
 * The map page's left panel (Figma 5172:81759): search + Dispatcher filter
 * over every truck, one card each. The fleet is not paginated, so
 * the list is virtualized — only the cards in view are mounted.
 */
export function FleetVehicleListPanel({
  vehicles,
  isLoading,
  isError,
  onRetry,
  totalCount,
  search,
  onSearchChange,
  filterConfig,
  rules,
  onRulesChange,
  onSelect,
  scrollOffsetRef,
  className,
}: FleetVehicleListPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: vehicles.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => CARD_HEIGHT_ESTIMATE,
    getItemKey: (index) => vehicles[index]?.uuid ?? index,
    gap: 6,
    paddingStart: 8,
    paddingEnd: 8,
    overscan: 6,
    initialOffset: () => scrollOffsetRef.current,
    onChange: (instance) => {
      scrollOffsetRef.current = instance.scrollOffset ?? 0;
    },
  });

  return (
    <section
      aria-label="Trucks"
      className={cn(
        "flex min-h-0 flex-col overflow-hidden rounded-2xl border border-line",
        className,
      )}
    >
      <div className="flex shrink-0 items-center gap-1 border-b border-line bg-surface-card p-2">
        <SearchField
          value={search}
          onChange={onSearchChange}
          aria-label="Search trucks"
          className="min-w-0 flex-1"
        />
        <QueryQuickFilter
          config={filterConfig}
          field={DISPATCHER_FILTER_FIELD}
          rules={rules}
          onChange={onRulesChange}
        />
      </div>

      {isError ? (
        <CompactErrorFallback
          message="Couldn't load the trucks."
          onRetry={onRetry}
          className="m-2 mb-0 shrink-0"
        />
      ) : null}

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-2">
        {isLoading ? (
          <div className="flex flex-col gap-1.5 py-2" aria-busy="true" aria-label="Loading trucks">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-[122px] rounded-xl" />
            ))}
          </div>
        ) : vehicles.length === 0 ? (
          // After a failed first load, the error above says it all.
          isError ? null : (
            <p className="px-2 py-8 text-center text-sm text-label-secondary">
              {totalCount === 0 ? "No trucks yet." : "Nothing matches the search or filter."}
            </p>
          )
        ) : (
          <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((item) => (
              <div
                key={item.key}
                ref={virtualizer.measureElement}
                data-index={item.index}
                className="absolute inset-x-0 top-0"
                style={{ transform: `translateY(${item.start}px)` }}
              >
                <FleetVehicleCard vehicle={vehicles[item.index]!} onSelect={onSelect} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
