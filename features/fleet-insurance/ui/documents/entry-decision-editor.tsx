"use client";

import type { ScheduleEntryRead } from "@/shared/api/generated/models";
import { normalizeVin, type InsuranceEntryDecisionValues } from "@/shared/schemas";
import { EntitySelect } from "@/shared/ui";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { unitRefLabel } from "../../lib/documents";
import { entryDecisionDraft, type EntryDecisionDraft } from "../../lib/documents-form";

type Action = InsuranceEntryDecisionValues["action"];

const CLEAR = "__clear";

const ACTION_LABEL: Record<Action, string> = {
  confirm: "Confirm the match",
  map: "Map to a unit",
  misread: "Misread — correct the VIN",
  not_in_fleet: "On the policy, not in the fleet",
  ignore: "Ignore — not a vehicle",
};

const triggerClass = "h-8 w-full rounded-lg border-line bg-surface text-sm/5 font-medium";

/**
 * One row's decision (guide 06 PATCH entries): confirm a suggestion (pick one
 * when there are several), map to any truck or trailer, correct a misread VIN,
 * keep it as "on the policy, not in the fleet", or ignore the line. Nothing is
 * sent here — the table batches every row's draft into one PATCH.
 */
export function EntryDecisionEditor({
  entry,
  draft,
  problem,
  disabled,
  onChange,
}: {
  entry: ScheduleEntryRead;
  draft: EntryDecisionDraft | undefined;
  problem: string | undefined;
  disabled: boolean;
  onChange: (draft: EntryDecisionDraft | null) => void;
}) {
  const suggestions = (entry.suggestions ?? []).filter((suggestion) => suggestion.uuid);
  const actions: Action[] = [
    ...(suggestions.length > 0 ? (["confirm"] as const) : []),
    "map",
    "misread",
    "not_in_fleet",
    "ignore",
  ];

  return (
    <div className="flex min-w-0 flex-col gap-1 py-1">
      <Select
        value={draft?.action ?? ""}
        onValueChange={(value) =>
          onChange(value === CLEAR ? null : entryDecisionDraft(entry, value as Action))
        }
        disabled={disabled}
      >
        <SelectTrigger className={triggerClass} aria-label={`Decision for ${entry.vin}`}>
          <SelectValue placeholder="Decide…" />
        </SelectTrigger>
        <SelectContent>
          {actions.map((action) => (
            <SelectItem key={action} value={action}>
              {ACTION_LABEL[action]}
            </SelectItem>
          ))}
          {draft ? <SelectItem value={CLEAR}>Leave undecided</SelectItem> : null}
        </SelectContent>
      </Select>

      {draft?.action === "confirm" && suggestions.length > 1 ? (
        <Select
          value={draft.unit_uuid}
          onValueChange={(uuid) => {
            const picked = suggestions.find((suggestion) => suggestion.uuid === uuid);
            onChange({
              ...draft,
              unit_uuid: uuid,
              unit_kind: picked?.kind === "trailer" ? "trailer" : "truck",
            });
          }}
          disabled={disabled}
        >
          <SelectTrigger className={triggerClass} aria-label="Which unit">
            <SelectValue placeholder="Which unit?" />
          </SelectTrigger>
          <SelectContent>
            {suggestions.map((suggestion) => (
              <SelectItem key={suggestion.uuid ?? ""} value={suggestion.uuid ?? ""}>
                {unitRefLabel(suggestion)}
                {suggestion.vin ? ` · ${suggestion.vin}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {draft?.action === "map" ? (
        <div className="flex gap-1">
          <Select
            value={draft.unit_kind}
            onValueChange={(kind) =>
              onChange({ ...draft, unit_kind: kind as "truck" | "trailer", unit_uuid: "" })
            }
            disabled={disabled}
          >
            <SelectTrigger className="h-8 w-[92px] shrink-0 rounded-lg border-line text-sm/5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="truck">Truck</SelectItem>
              <SelectItem value="trailer">Trailer</SelectItem>
            </SelectContent>
          </Select>
          <EntitySelect
            key={draft.unit_kind}
            entityType={draft.unit_kind}
            value={draft.unit_uuid || null}
            onChange={(uuid) => onChange({ ...draft, unit_uuid: uuid ?? "" })}
            disabled={disabled}
            placeholder={draft.unit_kind === "truck" ? "Pick a truck" : "Pick a trailer"}
            className="h-8 min-w-0 flex-1"
          />
        </div>
      ) : null}

      {draft?.action === "misread" ? (
        <Input
          value={draft.corrected_vin}
          onChange={(event) =>
            onChange({ ...draft, corrected_vin: normalizeVin(event.target.value) })
          }
          maxLength={17}
          disabled={disabled}
          aria-label={`Correct VIN for ${entry.vin}`}
          placeholder="The right VIN"
          className="h-8 rounded-lg font-mono text-sm"
        />
      ) : null}

      {problem ? (
        <p role="alert" className="text-xs/4 font-medium text-accent-red">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
