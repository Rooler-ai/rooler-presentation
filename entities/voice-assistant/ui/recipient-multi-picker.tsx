"use client";

import { useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";

import { isE164, toE164 } from "@/shared/schemas";
import { useScopeKey } from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";
import { EntitySelect } from "@/shared/ui/entity-select";
import { IconXClose } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import {
  RECIPIENT_KINDS,
  getRecipientKind,
  primaryRecipientPhone,
  type RecipientType,
} from "../model/recipient-types";

/** One picked recipient — what the form stores; the phone is resolved here. */
export interface BatchRecipient {
  type: RecipientType;
  uuid: string;
}

/** A recipient after its GET came back: the name and the number we would dial. */
export interface ResolvedBatchRecipient extends BatchRecipient {
  label: string;
  /** E.164, or null when the record has no (valid) phone — excluded from the batch. */
  phone: string | null;
  isLoading: boolean;
}

export interface RecipientMultiPickerProps {
  value: BatchRecipient[];
  onChange: (next: BatchRecipient[]) => void;
  /**
   * Fires whenever a recipient's name / phone resolves, so the form can count
   * dialable targets and build the request without re-fetching.
   */
  onResolved?: (resolved: ResolvedBatchRecipient[]) => void;
  className?: string;
}

const recipientKey = (r: BatchRecipient) => `${r.type}:${r.uuid}`;

/**
 * "Who are we calling?" for a batch: the same kind tabs as the single-call
 * {@link RecipientPicker} (plus Driver), each with a multi `EntitySelect`,
 * feeding ONE list of recipients across kinds. Every recipient's phone is
 * resolved from its own record (one GET per recipient, cached); a record with
 * no valid number stays in the list, flagged, but is not dialled.
 */
export function RecipientMultiPicker({
  value,
  onChange,
  onResolved,
  className,
}: RecipientMultiPickerProps) {
  const [type, setType] = useState<RecipientType>("driver");
  const kind = getRecipientKind(type);
  const scopeKey = useScopeKey();

  const selectedOfType = useMemo(
    () => value.filter((r) => r.type === type).map((r) => r.uuid),
    [value, type],
  );

  const setSelectedOfType = (uuids: string[]) => {
    const others = value.filter((r) => r.type !== type);
    onChange([...others, ...uuids.map((uuid) => ({ type, uuid }))]);
  };

  const remove = (target: BatchRecipient) =>
    onChange(value.filter((r) => recipientKey(r) !== recipientKey(target)));

  const queries = useQueries({
    queries: value.map((r) => ({
      queryKey: ["voice-recipient", scopeKey, r.type, r.uuid] as const,
      queryFn: () => getRecipientKind(r.type).resolve(r.uuid),
      staleTime: 5 * 60 * 1000,
    })),
  });

  const resolved = useMemo<ResolvedBatchRecipient[]>(
    () =>
      value.map((r, i) => {
        const q = queries[i];
        const data = q?.data ?? null;
        // Batches always dial the primary number — a per-recipient number
        // picker doesn't fit a list; the choice lives in the single-call form.
        const primary = primaryRecipientPhone(data);
        const e164 = primary ? toE164(primary) : null;
        return {
          ...r,
          label: data?.label ?? (q?.isError || (q?.isFetched && !data) ? "Unknown" : "…"),
          phone: e164 && isE164(e164) ? e164 : null,
          isLoading: Boolean(q?.isLoading),
        };
      }),
    // `queries` is a new array each render; its data/status are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [value, queries.map((q) => `${q.status}:${q.dataUpdatedAt}`).join("|")],
  );

  useEffect(() => {
    onResolved?.(resolved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved]);

  const dialable = resolved.filter((r) => r.phone).length;

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <Tabs value={type} onValueChange={(v) => setType(v as RecipientType)}>
        <TabsList className="w-full">
          {RECIPIENT_KINDS.map((k) => {
            const count = value.filter((r) => r.type === k.value).length;
            return (
              <TabsTrigger key={k.value} value={k.value} className="flex-1 gap-1.5">
                {k.label}
                {count ? (
                  <span className="rounded-full bg-surface-secondary px-1.5 text-[10px]/4 font-semibold tabular-nums text-label">
                    {count}
                  </span>
                ) : null}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      <EntitySelect
        multiple
        entityType={kind.batchEntitySelectType}
        value={selectedOfType}
        onChange={setSelectedOfType}
        placeholder={`Add ${kind.label.toLowerCase()}s…`}
      />

      {resolved.length ? (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
          {resolved.map((r) => (
            <li key={recipientKey(r)} className="flex items-center gap-3 px-3 py-2">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-2 text-sm/5 font-medium text-label">
                  <span className="truncate">{r.label}</span>
                  <span className="shrink-0 text-xs text-label-tertiary">
                    {getRecipientKind(r.type).label}
                  </span>
                </span>
                {r.isLoading ? (
                  <span className="flex items-center gap-1.5 text-xs text-label-tertiary">
                    <Spinner className="size-3" /> Loading phone…
                  </span>
                ) : r.phone ? (
                  <span className="font-mono text-xs text-label-secondary">{r.phone}</span>
                ) : (
                  <span className="text-xs text-accent-red">
                    No valid phone on file — will be skipped.
                  </span>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 shrink-0 text-label-tertiary"
                aria-label={`Remove ${r.label}`}
                onClick={() => remove(r)}
              >
                <IconXClose className="size-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      {resolved.length ? (
        <p className="text-xs tabular-nums text-label-tertiary">
          {dialable} of {resolved.length} recipient{resolved.length === 1 ? "" : "s"} dialable
        </p>
      ) : null}
    </div>
  );
}
