import type { ChecklistItem, PurposeChecklist } from "@/shared/api/generated/models";

export type ChecklistDraft = Record<string, ChecklistItem[]>;

export const draftFromChecklists = (checklists: readonly PurposeChecklist[]): ChecklistDraft =>
  Object.fromEntries(checklists.map((list) => [list.purpose, list.items.map((i) => ({ ...i }))]));

export const addChecklistItem = (items: readonly ChecklistItem[]): ChecklistItem[] => [
  ...items,
  { key: "", label: "", kind: "check", required: false },
];

export const updateChecklistItem = (
  items: readonly ChecklistItem[],
  index: number,
  patch: Partial<ChecklistItem>,
): ChecklistItem[] => items.map((item, i) => (i === index ? { ...item, ...patch } : item));

export const removeChecklistItem = (
  items: readonly ChecklistItem[],
  index: number,
): ChecklistItem[] => items.filter((_, i) => i !== index);

/** Swap with a neighbour; a move past either end returns the list as it was. */
export const moveChecklistItem = (
  items: readonly ChecklistItem[],
  index: number,
  direction: -1 | 1,
): ChecklistItem[] => {
  const target = index + direction;
  const next = [...items];
  const [from, to] = [next[index], next[target]];
  if (!from || !to) return next;
  next[index] = to;
  next[target] = from;
  return next;
};

/** `Fuel level (1/4)` → `fuel_level_1_4`, within the backend's 40 characters. */
export const checklistKeyFromLabel = (label: string): string =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

/** A blank key takes the label's slug, so the server's `item_3` fallback never renames an answer. */
const normalizeItems = (items: readonly ChecklistItem[]): ChecklistItem[] =>
  items.map((item) => ({
    key: item.key.trim() || checklistKeyFromLabel(item.label),
    label: item.label.trim(),
    kind: item.kind ?? "check",
    required: Boolean(item.required),
    ...(item.kind === "photos" ? { damage: Boolean(item.damage) } : {}),
  }));

const sameItems = (a: readonly ChecklistItem[], b: readonly ChecklistItem[]) =>
  JSON.stringify(normalizeItems(a)) === JSON.stringify(normalizeItems(b));

export const changedPurposes = (baseline: ChecklistDraft, draft: ChecklistDraft): string[] =>
  Object.keys(draft).filter((purpose) => !sameItems(baseline[purpose] ?? [], draft[purpose] ?? []));

/** `PUT` body's `checklists`: only the purposes that changed (those left out stay as they are). */
export const changedChecklistsPayload = (
  baseline: ChecklistDraft,
  draft: ChecklistDraft,
): Record<string, ChecklistItem[]> =>
  Object.fromEntries(
    changedPurposes(baseline, draft).map((purpose) => [
      purpose,
      normalizeItems(draft[purpose] ?? []),
    ]),
  );
