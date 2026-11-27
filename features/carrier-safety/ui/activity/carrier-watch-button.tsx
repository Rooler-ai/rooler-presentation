"use client";

import { useState } from "react";

import type { CarrierWatchRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconBell, IconCheck, IconInfoCircle } from "@/shared/ui/icons";
import { showSuccessToast } from "@/shared/ui/toast-helpers";

import {
  useCarrierWatchQuery,
  useCreateCarrierWatchMutation,
  useDeleteCarrierWatchMutation,
  useFmcsaSyncStatusQuery,
  useUpdateCarrierWatchMutation,
} from "../../hooks";
import { formatDate } from "../../lib";
import {
  alertKindLabel,
  alertKindsPayload,
  DEFAULT_ALERT_KINDS,
  OPT_IN_ALERT_KINDS,
} from "./activity-format";

export interface CarrierWatchButtonProps {
  /** Digits-only USDOT number. */
  dotNumber: string;
  /** For the confirmation copy ("Watching SWIFT …"); `null` when unknown. */
  legalName: string | null;
  className?: string;
}

/**
 * "Get alerts" / watch toggle (§12) — rendered by the carrier header and by
 * the Activity section's "not tracked" offer. Hidden without
 * `carrier:watch`. Not watched → a popover to pick alert kinds and watch;
 * watched → the same popover edits the kinds / note or stops watching.
 * `archived_since: null` reads "Setting up…"; sync-status `scope: "off"` adds
 * a quiet "Alerts aren't enabled on this environment".
 */
export function CarrierWatchButton(props: CarrierWatchButtonProps) {
  const canWatch = useCan(PERMISSIONS.CARRIER_WATCH);
  if (!canWatch) return null;
  return <WatchButton {...props} />;
}

function WatchButton({ dotNumber, legalName, className }: CarrierWatchButtonProps) {
  const [open, setOpen] = useState(false);
  const watchQuery = useCarrierWatchQuery(dotNumber);
  const watch = watchQuery.data ?? null;
  const known = watchQuery.data !== undefined;

  const label = !watch ? "Get alerts" : watch.archived_since ? "Watching" : "Setting up…";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={className}
          // An unknown state (still loading, or the lookup failed) can't offer
          // "watch" — it might already be watched (409).
          disabled={!known}
          aria-label={watch ? `Alerts for ${legalName ?? "this carrier"}` : undefined}
        >
          {watch ? (
            <IconCheck className="size-4 text-accent-green" aria-hidden />
          ) : (
            <IconBell className="size-4" aria-hidden />
          )}
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[340px] p-0">
        {open ? (
          <WatchForm
            key={watch?.uuid ?? "new"}
            dotNumber={dotNumber}
            legalName={legalName}
            watch={watch}
            onDone={() => setOpen(false)}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

interface WatchFormProps {
  dotNumber: string;
  legalName: string | null;
  watch: CarrierWatchRead | null;
  onDone: () => void;
}

function WatchForm({ dotNumber, legalName, watch, onDone }: WatchFormProps) {
  const [kinds, setKinds] = useState<Set<string>>(
    () => new Set(watch ? watch.effective_alert_kinds : DEFAULT_ALERT_KINDS),
  );
  const [note, setNote] = useState(watch?.note ?? "");
  const syncStatus = useFmcsaSyncStatusQuery();
  const create = useCreateCarrierWatchMutation();
  const update = useUpdateCarrierWatchMutation();
  const remove = useDeleteCarrierWatchMutation();
  const busy = create.isPending || update.isPending || remove.isPending;
  const name = legalName ?? "this carrier";

  const toggle = (kind: string, on: boolean) =>
    setKinds((prev) => {
      const next = new Set(prev);
      if (on) next.add(kind);
      else next.delete(kind);
      return next;
    });

  const submit = () => {
    const body = { note: note.trim() || null, alert_kinds: alertKindsPayload(kinds) };
    if (watch) {
      update.mutate(
        { watchUuid: watch.uuid, dotNumber, body },
        {
          onSuccess: () => {
            showSuccessToast("Alerts updated");
            onDone();
          },
        },
      );
    } else {
      create.mutate(
        { dot_number: dotNumber, ...body },
        {
          onSuccess: () => {
            showSuccessToast(`Watching ${name}`);
            onDone();
          },
        },
      );
    }
  };

  const stop = () => {
    if (!watch) return;
    remove.mutate(
      { watchUuid: watch.uuid, dotNumber },
      {
        onSuccess: () => {
          showSuccessToast(`Stopped watching ${name}`);
          onDone();
        },
      },
    );
  };

  return (
    <div className="flex flex-col">
      <div className="border-b border-line px-4 py-3">
        <p className="text-sm font-medium text-label">
          {watch ? "Alerts for this carrier" : "Watch this carrier"}
        </p>
        <p className="mt-0.5 text-xs text-label-secondary">
          {watch
            ? watch.archived_since
              ? `Watching since ${formatDate(watch.archived_since)}`
              : "Setting up… the first load of its records is still running."
            : "Keep its records and get an in-app alert when something changes."}
        </p>
        {syncStatus.data?.scope === "off" ? (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-label-tertiary">
            <IconInfoCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Alerts aren&apos;t enabled on this environment
          </p>
        ) : null}
      </div>

      <fieldset className="max-h-[260px] overflow-y-auto px-4 py-3" disabled={busy}>
        <legend className="mb-2 text-xs font-medium text-label-secondary">Alert me about</legend>
        <KindList kinds={DEFAULT_ALERT_KINDS} selected={kinds} onToggle={toggle} />
        <p className="mt-3 mb-2 text-xs font-medium text-label-secondary">Opt-in</p>
        <KindList kinds={OPT_IN_ALERT_KINDS} selected={kinds} onToggle={toggle} />
      </fieldset>

      <div className="border-t border-line px-4 py-3">
        <label htmlFor={`watch-note-${dotNumber}`} className="text-xs text-label-secondary">
          Note (optional)
        </label>
        <Textarea
          id={`watch-note-${dotNumber}`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="e.g. new partner"
          className="mt-1 min-h-0 text-sm"
          disabled={busy}
        />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-3">
        {watch ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-accent-red"
            onClick={stop}
            disabled={busy}
          >
            {remove.isPending ? "Removing…" : "Stop watching"}
          </Button>
        ) : (
          <span />
        )}
        <Button type="button" size="sm" onClick={submit} disabled={busy || kinds.size === 0}>
          {create.isPending || update.isPending ? "Saving…" : watch ? "Save" : "Watch"}
        </Button>
      </div>
    </div>
  );
}

function KindList({
  kinds,
  selected,
  onToggle,
}: {
  kinds: readonly string[];
  selected: ReadonlySet<string>;
  onToggle: (kind: string, on: boolean) => void;
}) {
  return (
    <ul className="space-y-1.5">
      {kinds.map((kind) => (
        <li key={kind}>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-label">
            <Checkbox
              checked={selected.has(kind)}
              onCheckedChange={(checked) => onToggle(kind, checked === true)}
            />
            {alertKindLabel(kind)}
          </label>
        </li>
      ))}
    </ul>
  );
}
