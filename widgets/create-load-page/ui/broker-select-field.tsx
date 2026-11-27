"use client";

import { useCallback, useMemo, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ChevronDownIcon } from "lucide-react";

import { createBrokerFormValuesToRequest, useCreateBrokerMutation } from "@/entities/broker";
import type { BrokerRead } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { isUuid } from "@/shared/lib/uuid";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { createBrokerFormSchema, type CreateBrokerFormValues } from "@/shared/schemas";
import { useScopeKey } from "@/shared/tenancy";
import {
  EditPhoneField,
  EditTextField,
  FloatingLabel,
  InfiniteScrollSentinel,
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { ENTITY_SOURCES, entitySelectKeys, type EntityOption } from "@/shared/ui/entity-select";
import { IconCheck, IconSearchLg } from "@/shared/ui/icons";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

export interface BrokerSelectFieldProps {
  value: string | null;
  onChange: (uuid: string | null) => void;
  /** Red asterisk on the floating label — the rule itself lives in the schema. */
  required?: boolean;
}

/* The list comes from the same source and query keys as `EntitySelect
   entityType="broker"` (`GET /brokers`), so this panel shows exactly what the
   shared picker shows and shares its cache. The earlier version went through
   `/core/search` and dropped every result whose optional `type` field was
   missing, which left the list empty. */
const brokerSource = ENTITY_SOURCES.broker;

/**
 * Broker picker of the create-load page (Figma 2144:173400 / 2470:46508) — a
 * float-label trigger that expands an inline panel: search + broker list +
 * "Add broker", where "Add broker" swaps the list for a create-broker form and
 * a successful create becomes the selected value.
 */
export function BrokerSelectField({ value, onChange, required }: BrokerSelectFieldProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"list" | "create">("list");
  const [query, setQuery] = useState("");
  // The trigger needs a human label; every pick passes through this component,
  // so the picked option is kept locally and its label used while `value` still
  // matches it. A value set from outside (a form reset, a prefilled draft) is
  // resolved by uuid instead, so a stale name can never sit on a new uuid.
  const [picked, setPicked] = useState<EntityOption | null>(null);
  const canCreateBroker = useCan(PERMISSIONS.BROKER_CREATE);
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  const pickedLabel = picked && picked.value === value ? picked.label : null;
  const resolved = useQuery({
    queryKey: entitySelectKeys.resolve(scopeKey, "broker", value ?? ""),
    queryFn: () => brokerSource.resolve(value as string),
    enabled: isUuid(value) && pickedLabel === null,
  });
  const triggerLabel = value ? (pickedLabel ?? resolved.data?.label ?? null) : null;

  const toggleOpen = useCallback(() => {
    setOpen((prev) => {
      if (!prev) setMode("list");
      return !prev;
    });
  }, []);

  const selectBroker = useCallback(
    (option: EntityOption) => {
      onChange(option.value);
      setPicked(option);
      setOpen(false);
    },
    [onChange],
  );

  const handleCreated = useCallback(
    (broker: BrokerRead) => {
      // Every broker picker on screen (this one, the shared EntitySelect) lists
      // the new broker on its next open.
      void queryClient.invalidateQueries({ queryKey: entitySelectKeys.byType(scopeKey, "broker") });
      selectBroker({ value: broker.uuid, label: broker.name });
      showSuccessToast(`Broker "${broker.name}" created successfully`);
    },
    [queryClient, scopeKey, selectBroker],
  );

  return (
    <div className="flex w-full flex-col gap-2">
      <button
        type="button"
        onClick={toggleOpen}
        className={cn(
          "group relative items-center border pe-10 text-left",
          floatingFieldSelectClassName,
          triggerLabel && floatingFieldFloatedPadding,
        )}
      >
        <FloatingLabel standalone floated={Boolean(triggerLabel)} floatOnFocus={false}>
          Broker{required ? <span className="text-accent-red"> *</span> : null}
        </FloatingLabel>
        <span className="min-w-0 truncate">{triggerLabel}</span>
        {/* Same chevron as the sibling ComboboxSelector triggers; anchored to
            the frame so the float-label padding can't drag it down. */}
        {/* size-4! — the shared select frame's [&_svg]:size-5 outranks a plain
            size class, and the siblings render this chevron at 16px. */}
        <ChevronDownIcon
          className={cn(
            "absolute right-3 top-1/2 size-4! shrink-0 -translate-y-1/2 text-muted-foreground/80 transition-transform duration-150",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div className="w-full overflow-hidden rounded-[14px] border border-line bg-surface">
          {mode === "list" ? (
            <BrokerListPanel
              query={query}
              onQueryChange={setQuery}
              selectedUuid={value}
              onSelect={selectBroker}
              onAddBroker={() => setMode("create")}
              canCreateBroker={canCreateBroker}
            />
          ) : (
            <CreateBrokerPanel onBack={() => setMode("list")} onCreated={handleCreated} />
          )}
        </div>
      ) : null}
    </div>
  );
}

interface BrokerListPanelProps {
  query: string;
  onQueryChange: (query: string) => void;
  selectedUuid: string | null;
  onSelect: (option: EntityOption) => void;
  onAddBroker: () => void;
  canCreateBroker: boolean;
}

function BrokerListPanel({
  query,
  onQueryChange,
  selectedUuid,
  onSelect,
  onAddBroker,
  canCreateBroker,
}: BrokerListPanelProps) {
  const search = useDebouncedValue(query.trim(), 300);
  const scopeKey = useScopeKey();
  // The same key as `EntitySelect entityType="broker"` (no extra params), so
  // both pickers read and invalidate one cache entry per search.
  const list = useInfiniteQuery({
    queryKey: entitySelectKeys.list(scopeKey, "broker", search, ""),
    queryFn: ({ pageParam }) => brokerSource.list(search || undefined, pageParam),
    getNextPageParam: (lastPage, allPages) => (lastPage.hasNext ? allPages.length + 1 : undefined),
    initialPageParam: 1,
    // A new search keeps the previous list on screen until its page lands,
    // instead of blinking through the spinner on every keystroke.
    placeholderData: keepPreviousData,
  });
  const options = useMemo(() => list.data?.pages.flatMap((p) => p.options) ?? [], [list.data]);
  // The sentinel watches this scroll box, not the viewport — clipped inside the
  // panel it would otherwise never intersect (see InfiniteScrollSentinel).
  const [scrollBox, setScrollBox] = useState<HTMLDivElement | null>(null);

  return (
    <>
      <div className="flex items-center gap-1.5 border-b border-line p-3">
        <div className="flex h-9 flex-1 items-center gap-2 rounded-xl border border-line bg-surface-card px-3">
          <IconSearchLg className="size-5 shrink-0 text-label-secondary" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={brokerSource.searchPlaceholder}
            className="w-full bg-transparent text-sm font-medium text-label outline-none placeholder:text-label-secondary"
          />
        </div>
        {canCreateBroker ? (
          <Button
            type="button"
            variant="outline"
            onClick={onAddBroker}
            className="h-9 rounded-xl bg-surface-card px-3 text-primary hover:text-primary"
          >
            Add broker
          </Button>
        ) : null}
      </div>

      <div ref={setScrollBox} className="max-h-[246px] overflow-y-auto px-3 pb-3">
        {list.isPending ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : list.isError ? (
          // The request itself is already reported (axios interceptor + query
          // cache); this only tells the user what they are looking at.
          <p className="flex items-center justify-center gap-2 py-6 text-sm text-label-secondary">
            Could not load brokers.
            <button
              type="button"
              onClick={() => void list.refetch()}
              className="font-medium text-primary"
            >
              Retry
            </button>
          </p>
        ) : options.length === 0 ? (
          <p className="py-6 text-center text-sm text-label-secondary">
            {brokerSource.emptyMessage}
          </p>
        ) : (
          <>
            {options.map((option) => {
              const selected = option.value === selectedUuid;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onSelect(option)}
                  className="flex w-full items-center gap-2 border-b border-line py-2 text-left"
                >
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full",
                      selected ? "bg-primary" : "border-[1.5px] border-line",
                    )}
                  >
                    {selected ? (
                      <IconCheck className="size-3.5 text-white" aria-hidden="true" />
                    ) : null}
                  </span>
                  <span className="truncate text-sm font-medium text-label">{option.label}</span>
                </button>
              );
            })}
            {list.hasNextPage ? (
              <InfiniteScrollSentinel
                onVisible={() => void list.fetchNextPage()}
                disabled={list.isFetchingNextPage}
                resetKey={options.length}
                root={scrollBox}
              />
            ) : null}
            {list.isFetchingNextPage ? (
              <div className="flex justify-center py-2">
                <Spinner />
              </div>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}

interface CreateBrokerPanelProps {
  onBack: () => void;
  onCreated: (broker: BrokerRead) => void;
}

/**
 * The panel's create state — same schema/mapper/mutation as the canonical
 * `CreateBrokerForm`, but float-label fields per this page's Figma and no
 * `<form>` element: the panel lives inside the create-load form, and nested
 * forms are invalid HTML.
 */
function CreateBrokerPanel({ onBack, onCreated }: CreateBrokerPanelProps) {
  const createBrokerMutation = useCreateBrokerMutation();

  const form = useForm<CreateBrokerFormValues>({
    resolver: zodResolver(createBrokerFormSchema) as unknown as Resolver<CreateBrokerFormValues>,
    defaultValues: { name: "", email: "", phone: "", mc_number: "" },
    mode: "onChange",
  });
  const isPending = createBrokerMutation.isPending;
  const { isValid } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      const broker = await createBrokerMutation.mutateAsync(
        createBrokerFormValuesToRequest(values),
      );
      onCreated(broker);
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not create the broker.");
    }
  });

  return (
    <>
      <div className="flex h-[60px] w-full items-center justify-between border-b border-line p-3">
        <span className="text-base font-semibold leading-6 text-label">Create Broker</span>
        <button type="button" onClick={onBack} className="text-sm font-medium text-accent-red">
          Cancel
        </button>
      </div>

      <Form {...form}>
        <div className="flex flex-col items-end gap-4 p-3">
          <div className="flex w-full flex-col gap-2.5">
            <EditTextField control={form.control} name="name" label="Broker name" required />
            <div className="flex w-full gap-2">
              <EditTextField control={form.control} name="email" label="Email" />
              <EditPhoneField control={form.control} name="phone" label="Phone number" />
            </div>
            <EditTextField control={form.control} name="mc_number" label="MC number" />
          </div>
          <Button
            type="button"
            onClick={() => void submit()}
            disabled={isPending || !isValid}
            className="h-9 rounded-xl px-3"
          >
            {isPending ? (
              <>
                <Spinner />
                Creating...
              </>
            ) : (
              "Create broker"
            )}
          </Button>
        </div>
      </Form>
    </>
  );
}
