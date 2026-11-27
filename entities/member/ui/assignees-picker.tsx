"use client";

import { useState, type ReactNode } from "react";

import { AssigneeSelect } from "./assignee-select";

/* The API's cap on one task's assignees. */
const MAX_ASSIGNEES = 20;

const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && a.every((uuid) => b.includes(uuid));

export interface AssigneesPickerProps {
  value: string[];
  /** The whole new list — the API replaces it. */
  onChange: (assigneeUuids: string[]) => void;
  /**
   * `true`: hand every tick to `onChange` at once (a form's own state).
   * `false` (default): the ticks are a draft under a Cancel / Save footer —
   * `onChange` runs once, on Save, so ticking three people is one PATCH. Closing
   * the list any other way (Cancel, a click outside, Escape) drops the draft.
   */
  live?: boolean;
  /** Names the person just ticked, for a trigger that shows who is picked. */
  onPick?: (person: { uuid: string; label: string }) => void;
  /** Office staff only — drivers are not offered (see `AssigneeSelect`). */
  staffOnly?: boolean;
  /** The task's company — only people with access to it are offered (see `AssigneeSelect`). */
  companyUuid?: string | null;
  /** The picked people's names, for any the directory does not return (see `AssigneeSelect`). */
  knownPeople?: readonly { uuid: string; full_name?: string | null }[];
  /** The trigger — a button that opens the picker. */
  children: ReactNode;
}

/**
 * Several assignees at a time, from the company's member directory — a task's on the
 * load page and on the company task board. Capped at the API's 20.
 */
export function AssigneesPicker({
  value,
  onChange,
  live = false,
  onPick,
  staffOnly,
  companyUuid,
  knownPeople,
  children,
}: AssigneesPickerProps) {
  const [draft, setDraft] = useState<string[]>(value);
  const current = live ? value : draft;

  return (
    <AssigneeSelect
      multiple
      staffOnly={staffOnly}
      companyUuid={companyUuid}
      knownPeople={knownPeople}
      value={current}
      onChange={(next, picked) => {
        if (next.length > MAX_ASSIGNEES) return;
        if (picked) onPick?.(picked);
        if (live) onChange(next);
        else setDraft(next);
      }}
      onOpenChange={(open) => {
        // Every opening starts from what is saved; a close without Save drops the draft.
        if (!live && open) setDraft(value);
      }}
      footer={
        live
          ? undefined
          : {
              canSave: !sameSet(draft, value),
              onSave: () => {
                if (!sameSet(draft, value)) onChange(draft);
              },
              onCancel: () => setDraft(value),
            }
      }
    >
      {children}
    </AssigneeSelect>
  );
}

/**
 * Names for a form's assignee uuids — the form holds only uuids. Seeded from
 * the task's own assignees (edit), then learnt from each pick.
 */
export function useAssigneeNames(initial: { uuid: string; full_name?: string | null }[] = []) {
  const [names, setNames] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      initial.map((person) => [person.uuid, person.full_name?.trim() || "Unknown"]),
    ),
  );
  const remember = (person: { uuid: string; label: string }) =>
    setNames((prev) =>
      prev[person.uuid] === person.label ? prev : { ...prev, [person.uuid]: person.label },
    );
  const namesOf = (uuids: string[]) => uuids.map((uuid) => names[uuid] ?? "Unknown");
  return { namesOf, remember };
}
