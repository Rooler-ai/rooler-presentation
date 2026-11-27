"use client";

import { useState, type FocusEvent, type KeyboardEvent } from "react";

import type { CarrierSummary } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { SearchField } from "@/shared/ui/search-field";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { Spinner } from "@/shared/ui/components/spinner";
import { cn } from "@/shared/lib/cn";

import { useCarrierSearchQuery } from "../hooks/use-carrier-search-query";
import { formatCityState, formatCount, formatMc } from "../lib/format";
import {
  CARRIER_SEARCH_FIELD_OPTIONS,
  CARRIER_SEARCH_FIELD_PLACEHOLDER,
  MIN_NAME_QUERY_LENGTH,
  parseCarrierSearchField,
  type CarrierSearchField,
} from "../lib/search-query";
import { FmcsaErrorState } from "./common/fmcsa-error-state";

const SEARCH_DEBOUNCE_MS = 350;
const RESULT_LIMIT = 10;

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
  pending: "Pending",
};

export interface CarrierSearchBoxProps {
  /** A carrier was picked (digits-only USDOT number). */
  onSelect: (dotNumber: string) => void;
  className?: string;
}

/**
 * One box for §1 search, with an explicit DOT / MC / Name selector next to
 * it — the backend wants exactly one of the three (handoff §1), so the field
 * picks which one instead of the box guessing from the text. DOT and MC both
 * accept any spelling with digits in it; Name needs 3+ characters. Debounced;
 * results drop down under the box. Enter opens a valid DOT straight away.
 */
export function CarrierSearchBox({ onSelect, className }: CarrierSearchBoxProps) {
  const [field, setField] = useState<CarrierSearchField>("dot_number");
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const debounced = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);
  const query = parseCarrierSearchField(debounced, field);
  const open = focused && text.trim() !== "";
  const search = useCarrierSearchQuery(query, { limit: RESULT_LIMIT }, { enabled: open });

  const pick = (dotNumber: string | number) => {
    setText("");
    setFocused(false);
    onSelect(String(dotNumber));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      setFocused(false);
      return;
    }
    // Enter on a result button is that button's click — only the input opens a typed DOT.
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
    const typed = parseCarrierSearchField(text, field);
    if (typed?.by === "dot_number") pick(typed.value);
  };

  // Focus moving into the dropdown (a result button, or the field selector) keeps it open.
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  };

  const typed = parseCarrierSearchField(text, field);
  const invalid = typed === null && text.trim() !== "";
  const settling = debounced !== text || (search.isFetching && search.data === undefined);
  const items = query ? (search.data?.items ?? []) : [];

  return (
    <div
      className={cn("relative flex flex-col gap-2", className)}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    >
      <div className="flex items-center gap-2">
        <SegmentedControl
          value={field}
          onValueChange={setField}
          options={CARRIER_SEARCH_FIELD_OPTIONS}
          size="xs"
          ariaLabel="Search carriers by"
        />
        <SearchField
          value={text}
          onChange={setText}
          placeholder={CARRIER_SEARCH_FIELD_PLACEHOLDER[field]}
          aria-label="Search FMCSA carriers"
          className="flex-1"
        />
      </div>
      {open ? (
        <div className="absolute top-full right-0 left-0 z-30 mt-1 max-h-96 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-lg">
          {invalid ? (
            <p className="px-3 py-2 text-sm text-label-tertiary">
              {field === "name"
                ? `Type at least ${MIN_NAME_QUERY_LENGTH} characters to search by name.`
                : `Type the digits of the ${field === "dot_number" ? "DOT" : "MC"} number.`}
            </p>
          ) : search.isError && !settling ? (
            <FmcsaErrorState
              compact
              error={search.error}
              onRetry={() => void search.refetch()}
              className="px-3 py-2"
            />
          ) : settling && items.length === 0 ? (
            <div className="flex items-center gap-2 px-3 py-2 text-sm text-label-tertiary">
              <Spinner className="size-4" /> Searching FMCSA…
            </div>
          ) : items.length === 0 ? (
            <p className="px-3 py-2 text-sm text-label-tertiary">No carriers found.</p>
          ) : (
            <ul role="listbox" aria-label="Carriers">
              {items.map((item) => (
                <li key={item.dot_number}>
                  <SearchResultRow item={item} onPick={pick} />
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

function SearchResultRow({
  item,
  onPick,
}: {
  item: CarrierSummary;
  onPick: (dotNumber: number) => void;
}) {
  const status = item.status ? STATUS_LABEL[item.status] : null;
  return (
    <button
      type="button"
      role="option"
      aria-selected={false}
      onClick={() => onPick(item.dot_number)}
      className="flex w-full flex-col gap-0.5 rounded-lg px-3 py-2 text-left hover:bg-surface-secondary focus-visible:bg-surface-secondary focus-visible:outline-none"
    >
      <span className="flex items-center gap-2">
        <span className="truncate text-sm font-medium text-label">{item.legal_name}</span>
        {status ? (
          <span
            className={cn(
              "shrink-0 text-xs",
              item.status === "active" ? "text-accent-green" : "text-label-tertiary",
            )}
          >
            {status}
          </span>
        ) : null}
      </span>
      {item.dba_name ? (
        <span className="truncate text-xs text-label-secondary">DBA {item.dba_name}</span>
      ) : null}
      <span className="truncate text-xs text-label-tertiary">
        USDOT {item.dot_number} · {formatMc(item.mc_numbers)} ·{" "}
        {formatCityState(item.city, item.state)} · {formatCount(item.power_units)} power units
      </span>
    </button>
  );
}
