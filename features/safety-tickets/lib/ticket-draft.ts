import type { CitationDraft, CitationExtractRead } from "@/shared/api/generated/models";
import { CITATION_OFFENSE_KINDS, type CitationFormValues } from "@/shared/schemas";

import { courtZoneForState, fromCourtAt } from "./court-time";

/*
 * New ticket's Auto Create (company sites + Safety 14 follow-ups,
 * "Item 5"): `POST /safety/citations/extract` → the `draft` (the
 * `CitationCreate` fields read off the ticket) onto the form. Pure, so the
 * merge rule and the court time are unit-tested.
 *
 * The rule: the person asked for the read, so whatever the ticket shows
 * replaces what the field holds; a field the ticket doesn't show (`null` =
 * not readable) keeps what the person typed. Nothing is saved: the person
 * checks the form and saves it with the usual create.
 */

export type TicketDraftPatch = Partial<CitationFormValues>;

const text = (value: string | null | undefined): string | null => {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
};

/** `250`, `"250.00"`, `"249.5"` → `"250"`, `"250"`, `"249.50"`; nonsense → null. */
export const draftAmountText = (amount: string | number | null | undefined): string | null => {
  if (amount === null || amount === undefined || amount === "") return null;
  const n = Number(amount);
  if (!Number.isFinite(n) || n < 0) return null;
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
};

const OFFENSE_KINDS: ReadonlySet<string> = new Set(CITATION_OFFENSE_KINDS);

/**
 * The draft → the form fields to set (only those the ticket shows), plus the
 * first stored upload as the ticket photo. `current` is the form as it stands
 * (for the notes and the state the court time is read in). `printed` is the
 * court date and time as the ticket shows them.
 */
export function ticketDraftToFormPatch(
  draft: CitationDraft,
  current: Pick<CitationFormValues, "state" | "notes">,
  ticketFileUuids: readonly string[] = [],
  printed: Pick<CitationExtractRead, "court_date" | "court_time"> = {},
): TicketDraftPatch {
  const patch: TicketDraftPatch = {};
  const setText = (
    key:
      | "citation_number"
      | "issued_on"
      | "location"
      | "offense_text"
      | "response_due_on"
      | "court_name"
      | "court_phone",
    value: string | null | undefined,
  ) => {
    const v = text(value);
    if (v !== null) patch[key] = v;
  };

  setText("citation_number", draft.citation_number);
  setText("issued_on", draft.issued_on);
  const state = text(draft.state)?.toUpperCase() ?? null;
  if (state && /^[A-Z]{2}$/.test(state)) patch.state = state;
  setText("location", draft.location);
  setText("offense_text", draft.offense_text);
  if (draft.offense_kind && OFFENSE_KINDS.has(draft.offense_kind)) {
    patch.offense_kind = draft.offense_kind as CitationFormValues["offense_kind"];
  }
  if (
    typeof draft.speed_over_mph === "number" &&
    Number.isInteger(draft.speed_over_mph) &&
    draft.speed_over_mph >= 0 &&
    draft.speed_over_mph <= 150
  ) {
    patch.speed_over_mph = String(draft.speed_over_mph);
  }
  if (typeof draft.in_cmv === "boolean") patch.in_cmv = draft.in_cmv;
  if (draft.hazmat_placarded === true) patch.hazmat_placarded = true;
  const amount = draftAmountText(draft.amount);
  if (amount !== null) patch.amount = amount;
  setText("response_due_on", draft.response_due_on);
  setText("court_name", draft.court_name);
  setText("court_phone", draft.court_phone);

  // The court time comes with the court zone's offset; read it back on that
  // zone's clock. A zone that is just the state's own shows as "the state's
  // zone" (`""`), as on Edit.
  if (draft.court_at) {
    const stateZone = courtZoneForState(patch.state ?? current.state);
    const zone = text(draft.court_timezone) ?? stateZone;
    const court = fromCourtAt(draft.court_at, zone);
    if (court.date) {
      patch.court_date = court.date;
      patch.court_time = court.time;
      patch.court_timezone = zone && zone !== stateZone ? zone : "";
    }
  } else if (printed.court_date && /^\d{4}-\d{2}-\d{2}$/.test(printed.court_date)) {
    // A two-zone state has no `court_at` (a warning says so): the printed wall
    // clock goes in as is and the zone stays for the person to pick. The form
    // holds a wall clock, so picking the zone doesn't move it.
    patch.court_date = printed.court_date;
    if (printed.court_time && /^\d{2}:\d{2}$/.test(printed.court_time)) {
      patch.court_time = printed.court_time;
    }
  }

  // The court's address goes in the notes; what the person wrote stays above it.
  const notes = text(draft.notes);
  if (notes) {
    const before = current.notes.trim();
    if (!before) patch.notes = notes;
    else if (!before.includes(notes)) patch.notes = `${before}\n${notes}`;
  }

  const file = ticketFileUuids.find(Boolean);
  if (file) patch.ticket_file_uuid = file;
  return patch;
}

/** How many ticket fields the read filled (the photo isn't one). */
export const filledFieldCount = (patch: TicketDraftPatch): number => {
  const keys = new Set(Object.keys(patch));
  keys.delete("ticket_file_uuid");
  // The court date, time and zone are one fact to the person.
  if (keys.has("court_date")) {
    keys.delete("court_time");
    keys.delete("court_timezone");
  }
  return keys.size;
};
