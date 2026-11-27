import type {
  ChecklistItem,
  YardVisitArrive,
  YardVisitArriveRead,
} from "@/shared/api/generated/models";
import type { YardVisitArriveFormValues } from "@/shared/schemas";
import { capitalize } from "@/shared/lib/format";

export const arriveFormDefaults = (items: readonly ChecklistItem[]): YardVisitArriveFormValues => ({
  answers: items.map((item) => ({ value: (item.kind ?? "check") === "check" ? null : "" })),
  odometer: "",
  note: "",
});

/** The checklist asks for the odometer itself, so the separate field would ask twice. */
export const checklistAsksOdometer = (items: readonly ChecklistItem[]): boolean =>
  items.some((item) => item.key === "odometer");

/** Photos on this item open the damage card: the default item, or a company item flagged so. */
export const isDamageItem = (item: ChecklistItem): boolean =>
  item.kind === "photos" && (Boolean(item.damage) || item.key === "damage_photos");

/**
 * `answers: {key: value}` as the backend reads it: a check is `true` / `false`,
 * a number is an integer (anything else goes as typed, and the server answers
 * "…: enter a number"), text is a string, a `photos` item is its own photo
 * uuids. An unanswered item is left out, which is what its "Fill in: …" 422
 * looks for; `false` counts as answered.
 */
export const arriveBody = (
  items: readonly ChecklistItem[],
  values: YardVisitArriveFormValues,
  photosByItem: Readonly<Record<string, readonly string[]>>,
): YardVisitArrive => {
  const answers: Record<string, boolean | number | string | string[]> = {};
  items.forEach((item, index) => {
    if (item.kind === "photos") {
      const photos = photosByItem[item.key] ?? [];
      if (photos.length > 0) answers[item.key] = [...photos];
      return;
    }
    const value = values.answers[index]?.value;
    if (value === null || value === undefined) return;
    if (typeof value === "boolean") {
      answers[item.key] = value;
      return;
    }
    const text = value.trim();
    if (!text) return;
    answers[item.key] = item.kind === "number" && /^\d+$/.test(text) ? Number(text) : text;
  });
  const note = values.note.trim();
  return {
    answers,
    ...(values.odometer ? { odometer: Number(values.odometer) } : {}),
    ...(note ? { note } : {}),
  };
};

/** What the check-in did, one sentence per consequence. */
export const arriveOutcomeLines = (
  result: Pick<YardVisitArriveRead, "released" | "assigned" | "fuel_cards_returned" | "damage">,
): string[] => {
  const lines: string[] = [];
  for (const unit of result.released ?? [])
    lines.push(`${capitalize(unit)} released from the driver.`);
  if (result.assigned) lines.push(`${capitalize(result.assigned)} assigned to the driver.`);
  const cards = result.fuel_cards_returned ?? 0;
  if (cards > 0) lines.push(`${cards} fuel ${cards === 1 ? "card" : "cards"} taken back.`);
  if (result.damage) {
    lines.push("Damage photos saved. A card was opened to look at them; no work order was made.");
  }
  return lines;
};
