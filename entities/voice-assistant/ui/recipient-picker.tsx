"use client";

import { useEffect } from "react";

import { AssigneeSelect } from "@/entities/member";
import { SegmentedControl } from "@/shared/ui";
import { EntitySelect } from "@/shared/ui/entity-select";

import {
  SINGLE_CALL_RECIPIENT_KINDS,
  getRecipientKind,
  type RecipientType,
} from "../model/recipient-types";
import { CallSettingCard, callControlClass } from "./call-setting-card";

/**
 * Segment options for the kind switcher — derived from the single source of
 * truth so a kind added (or removed) there shows up here untouched. Module
 * scope keeps the array identity stable across renders.
 */
const RECIPIENT_KIND_OPTIONS = SINGLE_CALL_RECIPIENT_KINDS.map((k) => ({
  value: k.value,
  label: k.label,
}));

export interface RecipientPickerProps {
  type: RecipientType;
  onTypeChange: (next: RecipientType) => void;
  uuid: string | null;
  onUuidChange: (next: string | null) => void;
  /** Rendered under the picker (loading, phone preview, error). */
  status?: React.ReactNode;
}

/**
 * "Who are we calling?" — a segmented switcher for the recipient kind (User /
 * Vendor / Broker / Contact) plus the appropriate picker for that kind. The
 * User segment uses `AssigneeSelect` for the department-filtered team directory
 * (covers both office members and drivers); the others use the universal
 * `EntitySelect`. Switching kinds clears the previously picked uuid.
 */
export function RecipientPicker({
  type,
  onTypeChange,
  uuid,
  onUuidChange,
  status,
}: RecipientPickerProps) {
  const kind = getRecipientKind(type);

  // Whenever the type changes, drop the stale uuid so the next selection is
  // always resolved against the new endpoint.
  useEffect(() => {
    onUuidChange(null);
    // Intentionally react ONLY to `type` changes — the parent controls both
    // fields, and we don't want an infinite loop on uuid updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  return (
    <CallSettingCard title="Recipient">
      <div className="space-y-2">
        {/* md's segments are a fixed 100px — share the row instead. */}
        <SegmentedControl
          value={type}
          onValueChange={onTypeChange}
          options={RECIPIENT_KIND_OPTIONS}
          size="md"
          ariaLabel="Recipient kind"
          className="flex w-full rounded-xl [&>button]:w-auto [&>button]:flex-1"
        />

        {kind.entitySelectType ? (
          <EntitySelect
            entityType={kind.entitySelectType}
            value={uuid}
            onChange={onUuidChange}
            placeholder={`Select a ${kind.label.toLowerCase()}…`}
            className={callControlClass}
          />
        ) : (
          <AssigneeSelect
            value={uuid}
            onChange={onUuidChange}
            placeholder="Select a user…"
            allowNone={false}
            className={callControlClass}
          />
        )}

        {status}
      </div>
    </CallSettingCard>
  );
}
