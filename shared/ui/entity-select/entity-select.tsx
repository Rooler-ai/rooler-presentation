"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { isUuid } from "@/shared/lib/uuid";
import { useKnownAccessibleCompanies, useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { ComboboxSelector } from "@/shared/ui/components/combobox-selector";
import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { DriverContractIndicator } from "@/shared/ui/driver-contract-indicator";
import { companiesFingerprint, optionSecondaryLine, showsOptionCompany } from "./company-options";
import {
  ENTITY_SOURCES,
  type EntityOption,
  type EntitySourceParams,
  type EntityType,
} from "./entity-sources";
import { entitySelectKeys } from "./query-keys";

interface BaseProps {
  /** Which entity to pick (drives the data source + labels). */
  entityType: EntityType;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerId?: string;
  /**
   * Set by `FormControl` (the form item's id). Used as the trigger's id when no
   * `triggerId` is given, so the field's `<label>` names the control — without
   * it a screen reader, and a test, saw an unnamed combobox.
   */
  id?: string;
  /** Extra filters forwarded to the data source (e.g. `{ category_uuid }`). */
  params?: EntitySourceParams;
  /**
   * Options the caller rules out, whatever the source says about them: they
   * stay listed, greyed, with `hint` under the label. For a rule the source
   * cannot know — "Already on this charge" comes from another endpoint.
   */
  blocked?: EntitySelectBlocked;
}

export type EntitySelectBlocked = { values: readonly string[]; hint: string };

/** The source's option, or its blocked twin when the caller ruled it out. */
const withBlocked = (
  option: EntityOption,
  blockedValues: ReadonlySet<string>,
  hint: string | undefined,
): EntityOption =>
  blockedValues.has(option.value)
    ? { ...option, disabled: true, hint: hint ?? option.hint }
    : option;

const useBlockedValues = (blocked: EntitySelectBlocked | undefined): ReadonlySet<string> =>
  useMemo(() => new Set(blocked?.values ?? []), [blocked?.values]);

interface SingleProps extends BaseProps {
  multiple?: false;
  /** Selected entity `uuid` (or null). */
  value: string | null;
  onChange: (uuid: string | null) => void;
  /**
   * Fires next to `onChange` with the option the user picked, so a caller that
   * needs the human label (a preview, a summary line) doesn't have to re-fetch
   * the entity by uuid. `null` when the selection is cleared.
   */
  onSelect?: (option: EntityOption | null) => void;
  allowNone?: boolean;
  showAddButton?: boolean;
  onAddClick?: () => void;
  /** Rendered between the search box and the list — a tab strip, a hint line. */
  listHeader?: ReactNode;
  /**
   * The current value's label when the source can't resolve it — a record
   * that still points at a since-deleted row (a work order's deleted shop
   * site: `GET /settings/sites/{uuid}` 404s, the work order keeps its name).
   * Used only while the value is neither in the list nor resolved.
   */
  selectedLabel?: string | null;
}

interface MultiProps extends BaseProps {
  multiple: true;
  /** Selected entity `uuid`s. */
  value: string[];
  onChange: (uuids: string[]) => void;
}

export type EntitySelectProps = SingleProps | MultiProps;

/**
 * The serialized params of the list key. The `company` source reads the
 * auth-me cache instead of the network, so its key also carries that cache's
 * companies — an access change or the realtime 4001 refetch re-lists it.
 */
const useParamsKey = (entityType: EntityType, params: EntitySourceParams | undefined): string => {
  const companies = useKnownAccessibleCompanies();
  const base = params ? JSON.stringify(params) : "";
  return entityType === "company" ? `${base}#${companiesFingerprint(companies)}` : base;
};

/**
 * Whether rows name their company: the CURRENT selection spans several
 * companies and the picker is not scoped to one (`params.companyUuid`).
 */
const useShowOptionCompany = (params: EntitySourceParams | undefined): boolean => {
  const singleCompanyId = useSingleCompanyId();
  return showsOptionCompany({ singleCompanyId, companyUuid: params?.companyUuid });
};

/**
 * Universal searchable entity picker — one component for every entity dropdown
 * (driver / truck / trailer / broker / vendor / place). The dropdown shows each
 * entity's human label (driver full name, truck number, vendor name…), searches
 * the server by it, and the value is always the entity `uuid`.
 *
 * `multiple` switches between single-select (value `string | null`) and
 * multi-select (value `string[]`); both read from the same `ENTITY_SOURCES`.
 *
 * Under a multi-company selection a company-owned row (truck, driver, work
 * order…) shows its company under the label; a pool unit says "Unassigned
 * pool". `entityType="company"` picks among the accessible companies.
 */
export function EntitySelect(props: EntitySelectProps) {
  if (props.multiple) return <EntityMultiSelect {...props} />;
  return <EntitySingleSelect {...props} />;
}

function EntitySingleSelect({
  entityType,
  value,
  onChange,
  onSelect,
  placeholder,
  allowNone = false,
  disabled,
  triggerId,
  id,
  className,
  showAddButton,
  onAddClick,
  params,
  listHeader,
  selectedLabel,
  blocked,
}: SingleProps) {
  const source = ENTITY_SOURCES[entityType];
  const blockedValues = useBlockedValues(blocked);
  const blockedHint = blocked?.hint;
  const scopeKey = useScopeKey();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const paramsKey = useParamsKey(entityType, params);
  const showCompany = useShowOptionCompany(params);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const query = useInfiniteQuery({
    queryKey: entitySelectKeys.list(scopeKey, entityType, debounced.trim(), paramsKey),
    queryFn: ({ pageParam = 1 }) =>
      source.list(debounced.trim() || undefined, pageParam as number, params),
    getNextPageParam: (lastPage, allPages) => (lastPage.hasNext ? allPages.length + 1 : undefined),
    initialPageParam: 1,
  });

  const loadedOptions = useMemo(
    () =>
      query.data?.pages.flatMap((p) =>
        p.options.map((option) => withBlocked(option, blockedValues, blockedHint)),
      ) ?? [],
    [query.data, blockedValues, blockedHint],
  );

  // Resolve the selected value's label so the trigger never shows a bare uuid.
  // isUuid guards the `/{uuid}` fetch from junk values leaking out of URL
  // params or storage ("true", "undefined") — those 422 server-side.
  const needsResolve = isUuid(value) && !loadedOptions.some((o) => o.value === value);
  const resolved = useQuery({
    queryKey: entitySelectKeys.resolve(scopeKey, entityType, value ?? ""),
    queryFn: () => source.resolve(value as string),
    enabled: needsResolve,
  });

  const options = useMemo(() => {
    if (!needsResolve) return loadedOptions;
    if (resolved.data) return [resolved.data, ...loadedOptions];
    // Unresolvable (deleted) or still resolving: the caller's own label, if any.
    return selectedLabel && value
      ? [{ value, label: selectedLabel }, ...loadedOptions]
      : loadedOptions;
  }, [needsResolve, resolved.data, loadedOptions, selectedLabel, value]);

  /* Driver rows get the live-board contract indicator (type pill / warning
     triangle with a tooltip) right after the name; the hint line gains the
     row's company under a multi-company selection. */
  const showContractIndicator = entityType === "driver";
  const displayOptions = useMemo(
    () =>
      options.map((option) => ({
        ...option,
        hint: optionSecondaryLine(option, showCompany),
        badge: showContractIndicator ? (
          <DriverContractIndicator
            contractType={option.contractType}
            hasActiveContract={option.hasActiveContract ?? true}
          />
        ) : undefined,
      })),
    [showContractIndicator, showCompany, options],
  );

  return (
    <ComboboxSelector
      value={value}
      onChange={(next) => {
        onChange(next);
        onSelect?.(next ? (options.find((option) => option.value === next) ?? null) : null);
      }}
      options={displayOptions}
      placeholder={placeholder}
      searchPlaceholder={source.searchPlaceholder}
      emptyMessage={source.emptyMessage}
      allowNone={allowNone}
      disabled={disabled}
      triggerId={triggerId ?? id}
      className={className}
      onSearch={setSearch}
      onLoadMore={() => void query.fetchNextPage()}
      hasMore={Boolean(query.hasNextPage)}
      isLoading={query.isFetching}
      showAddButton={showAddButton}
      onAddClick={onAddClick}
      addButtonLabel={source.addButtonLabel}
      listHeader={listHeader}
    />
  );
}

function EntityMultiSelect({
  entityType,
  value,
  onChange,
  placeholder,
  disabled,
  className,
  params,
  blocked,
}: MultiProps) {
  const source = ENTITY_SOURCES[entityType];
  const blockedValues = useBlockedValues(blocked);
  const blockedHint = blocked?.hint;
  const scopeKey = useScopeKey();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const paramsKey = useParamsKey(entityType, params);
  const showCompany = useShowOptionCompany(params);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  /* The list is paged here rather than through `MultipleSelector`'s own
     `onSearch`, which only ever asks for page 1 and replaces what it holds —
     that capped every multi picker at the first page. Owning the query is what
     the single-select does too, and it is what makes `onLoadMore` work. */
  const query = useInfiniteQuery({
    queryKey: entitySelectKeys.multi(scopeKey, entityType, debounced.trim(), paramsKey),
    queryFn: ({ pageParam = 1 }) =>
      source.list(debounced.trim() || undefined, pageParam as number, params),
    getNextPageParam: (lastPage, allPages) => (lastPage.hasNext ? allPages.length + 1 : undefined),
    initialPageParam: 1,
  });

  const loadedOptions = useMemo<Option[]>(
    () =>
      query.data?.pages.flatMap((p) =>
        // `disable` is what makes a row unselectable — a driver with no active
        // contract under `requireActiveContract`, a truck already spoken for, or
        // one the caller ruled out (`blocked`).
        p.options.map((o) => ({
          value: o.value,
          label: o.label,
          disable: o.disabled || blockedValues.has(o.value),
        })),
      ) ?? [],
    [query.data, blockedValues],
  );

  /* The `Option` shape a row is selected through only carries strings and
     booleans, so the contract indicator and the "why not" hint are looked up
     from the source option when the row is drawn. */
  const optionMeta = useMemo(() => {
    const map = new Map<string, EntityOption>();
    query.data?.pages.forEach((p) =>
      p.options.forEach((o) => map.set(o.value, withBlocked(o, blockedValues, blockedHint))),
    );
    return map;
  }, [query.data, blockedValues, blockedHint]);

  const showContractIndicator = entityType === "driver";

  // Labels for the selected uuids. Picking from the dropdown already carries the
  // label, so a chip the user just chose is named immediately and costs no
  // request — only uuids that arrive from the server (edit mode) are resolved.
  const [labels, setLabels] = useState<Record<string, string>>({});

  const learn = useCallback((opts: readonly { value: string; label: string }[]) => {
    setLabels((prev) => {
      let next = prev;
      for (const o of opts) {
        if (next[o.value] === o.label) continue;
        if (next === prev) next = { ...prev };
        next[o.value] = o.label;
      }
      return next;
    });
  }, []);

  const missing = useMemo(() => value.filter((uuid) => !(uuid in labels)), [value, labels]);

  const { data: resolved } = useQuery({
    queryKey: entitySelectKeys.resolveMany(scopeKey, entityType, missing.join(",")),
    queryFn: async () => {
      // Each uuid settles on its own: a deleted (404), forbidden (403) or
      // unreachable entity is named "Unknown" instead of rejecting the whole
      // batch — a rejected batch left the field locked and empty for good.
      const opts = await Promise.all(
        missing.map((uuid) => Promise.resolve(source.resolve(uuid)).catch(() => undefined)),
      );
      return missing.map((uuid, i) => opts[i] ?? { value: uuid, label: "Unknown" });
    },
    enabled: missing.length > 0,
  });

  useEffect(() => {
    if (resolved) learn(resolved);
  }, [resolved, learn]);

  // Every page that arrives names the uuids it carries, so a value already in the
  // list never costs a `resolve` round-trip.
  useEffect(() => {
    if (loadedOptions.length > 0) learn(loadedOptions);
  }, [loadedOptions, learn]);

  // A uuid is never rendered as a label: until every name is known the chips are
  // withheld and the field is locked, so a mid-flight edit can't drop a value.
  const isResolving = missing.length > 0;

  const selectedOptions = useMemo<Option[]>(
    () => (isResolving ? [] : value.map((uuid) => ({ value: uuid, label: labels[uuid] ?? "" }))),
    [isResolving, value, labels],
  );

  return (
    <MultipleSelector
      value={selectedOptions}
      onChange={(opts) => {
        learn(opts);
        onChange(opts.map((o) => o.value));
        // Selecting clears the input inside the selector; drop the term with it
        // so the list doesn't stay narrowed by something no longer typed.
        setSearch("");
      }}
      options={loadedOptions}
      renderOption={(option) => {
        const meta = optionMeta.get(option.value);
        const secondary = meta ? optionSecondaryLine(meta, showCompany) : undefined;
        // The label (a unit number, a name) is what the row IS, so it never
        // gives way: the hint sits under it and is what truncates. In a narrow
        // form column the two did not fit side by side, and the un-shrinkable
        // hint squeezed the label out of the row entirely.
        return (
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate">{option.label}</span>
              {showContractIndicator ? (
                <DriverContractIndicator
                  contractType={meta?.contractType}
                  hasActiveContract={meta?.hasActiveContract ?? true}
                />
              ) : null}
            </span>
            {secondary ? (
              <span className="truncate text-xs text-muted-foreground">{secondary}</span>
            ) : null}
          </span>
        );
      }}
      // Four chips to a row: each takes a quarter of the field (minus the gaps)
      // and truncates inside it, so a fleet of picks stays a tidy grid instead
      // of a ragged run of labels.
      badgeClassName="w-[calc(25%-3px)] min-w-0 pl-1.5 pe-6 [&>span]:truncate [&>button]:size-6"
      // The field-level clear-all cross would steal the fourth chip's width from
      // the first row; every chip carries its own cross, which is enough.
      hideClearAllButton
      inputProps={{ onValueChange: setSearch }}
      // The server already narrowed by the typed term; cmdk must not filter the
      // appended pages a second time.
      commandProps={{ shouldFilter: false }}
      onLoadMore={() => void query.fetchNextPage()}
      hasMore={Boolean(query.hasNextPage)}
      isLoadingMore={query.isFetchingNextPage}
      // Portalled: the inline dropdown is an absolute child of the field, so any
      // `overflow-hidden` ancestor (a modal, a grid cell) clipped it.
      dropdownPortal
      placeholder={placeholder ?? source.searchPlaceholder}
      disabled={disabled || isResolving}
      className={className}
      emptyIndicator={
        query.isPending ? (
          // Rendering nothing while the first page is in flight reads as "no
          // options" rather than "still loading".
          <div className="flex flex-col gap-1 p-1" aria-busy="true" aria-live="polite">
            <span className="sr-only">Loading options…</span>
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full rounded-md" />
            ))}
          </div>
        ) : (
          <p className="py-2 text-center text-sm text-muted-foreground">{source.emptyMessage}</p>
        )
      }
    />
  );
}
