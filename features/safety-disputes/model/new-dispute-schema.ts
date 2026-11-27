import { z } from "zod";

import type {
  CourtUpdate,
  DisputeCreate,
  DisputeKind,
  RecordOption,
} from "@/shared/api/generated/models";

/** The note the reviewer reads must be 20+ characters (handoff 04). */
export const NOTE_MIN_LENGTH = 20;

/** Where a wrong unit points: a fleet truck, a fleet trailer, or a VIN + plate. */
export type UnitMode = "truck" | "trailer" | "vin";

/**
 * The "New dispute" modal. Client checks reuse the server's sentences, in the
 * server's order, so a message never changes between a client and a 422 miss.
 */
export const newDisputeSchema = z
  .object({
    recordKey: z.string(),
    kind: z.string(),
    requestedCode: z.string(),
    correctDriverUuid: z.string().nullable(),
    unitMode: z.enum(["truck", "trailer", "vin"]),
    correctUnitUuid: z.string().nullable(),
    correctVin: z.string(),
    correctPlate: z.string(),
    duplicateReportNumber: z.string(),
    note: z.string(),
    ownerUuid: z.string().nullable(),
    targetDate: z.string(),
  })
  .superRefine((values, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });

    if (!values.recordKey) return issue("recordKey", "Choose a violation or crash.");
    if (!values.kind) return issue("kind", "Choose what you’re asking for.");
    if (values.kind === "wrong_code" && !values.requestedCode.trim()) {
      issue("requestedCode", "Enter the code it should be.");
    }
    if (values.kind === "wrong_driver" && !values.correctDriverUuid) {
      issue("correctDriverUuid", "Pick the driver who was driving.");
    }
    if (values.kind === "wrong_unit") {
      const ok =
        values.unitMode === "vin"
          ? Boolean(values.correctVin.trim() && values.correctPlate.trim())
          : Boolean(values.correctUnitUuid);
      if (!ok)
        issue("correctUnitUuid", "Pick the right truck or trailer, or enter its VIN and plate.");
    }
    if (values.note.trim().length < NOTE_MIN_LENGTH) {
      issue("note", "Explain what happened in a sentence or two. The reviewer reads this.");
    }
  });

export type NewDisputeValues = z.infer<typeof newDisputeSchema>;

export const NEW_DISPUTE_DEFAULTS: NewDisputeValues = {
  recordKey: "",
  kind: "",
  requestedCode: "",
  correctDriverUuid: null,
  unitMode: "truck",
  correctUnitUuid: null,
  correctVin: "",
  correctPlate: "",
  duplicateReportNumber: "",
  note: "",
  ownerUuid: null,
  targetDate: "",
};

/** Kinds that contest the whole inspection: `violation_uuids` stays empty. */
const WHOLE_INSPECTION_KINDS = new Set(["wrong_carrier", "duplicate_inspection"]);

/** Kinds that name the other copy: the form asks for its report number. */
export const DUPLICATE_KINDS = new Set(["duplicate_inspection", "crash_duplicate"]);

const blankToNull = (value: string): string | null => (value.trim() ? value.trim() : null);

/** The picker key "violation:{uuid}" / "crash:{uuid}" → the record params for `/options`. */
export const recordParams = (
  record: Pick<RecordOption, "kind" | "uuid">,
): { violation_uuid: string } | { crash_uuid: string } =>
  record.kind === "crash" ? { crash_uuid: record.uuid } : { violation_uuid: record.uuid };

/**
 * Form values + the picked record → `POST /disputes`. Only the fields the
 * chosen kind uses are sent; the server fills subject type, title, owner and
 * target date when they are left out.
 */
export const buildDisputeCreate = (
  values: NewDisputeValues,
  record: Pick<RecordOption, "kind" | "uuid" | "inspection_uuid">,
): DisputeCreate => {
  const kind = values.kind as DisputeKind;
  const body: DisputeCreate = { kind, note: values.note.trim() };

  if (record.kind === "crash") {
    body.crash_uuid = record.uuid;
  } else if (WHOLE_INSPECTION_KINDS.has(kind)) {
    body.inspection_uuid = record.inspection_uuid ?? null;
    body.violation_uuids = [];
  } else {
    body.violation_uuids = [record.uuid];
  }

  if (kind === "wrong_code") body.requested_code = blankToNull(values.requestedCode);
  // The float-label pickers clear to "" — the wire wants null.
  if (kind === "wrong_driver") body.correct_driver_uuid = values.correctDriverUuid || null;
  if (kind === "wrong_unit") {
    if (values.unitMode === "vin") {
      body.correct_vin = blankToNull(values.correctVin);
      body.correct_plate = blankToNull(values.correctPlate);
    } else {
      body.correct_unit_uuid = values.correctUnitUuid || null;
    }
  }
  if (DUPLICATE_KINDS.has(kind)) {
    body.duplicate_of_report_number = blankToNull(values.duplicateReportNumber);
  }
  if (values.ownerUuid) body.owner_user_uuid = values.ownerUuid;
  if (values.targetDate) body.target_date = values.targetDate;
  return body;
};

/** PATCH withdraw: the reason must be 10+ characters. */
export const WITHDRAW_REASON_MIN_LENGTH = 10;

export const withdrawSchema = z.object({
  reason: z
    .string()
    .refine((v) => v.trim().length >= WITHDRAW_REASON_MIN_LENGTH, "Say why it is withdrawn."),
});

/** PATCH owner / target date / title. */
export const editDisputeSchema = z.object({
  title: z.string().refine((v) => v.trim().length > 0, "Give the dispute a title."),
  ownerUuid: z.string().nullable(),
  targetDate: z.string(),
});

export type EditDisputeValues = z.infer<typeof editDisputeSchema>;

/**
 * A "Not disputed" candidate's owner and next step (BAC-505): the owner may be
 * none; a step with words needs its day (the backend's 422 says the same).
 */
export const candidateStepSchema = z
  .object({
    ownerUuid: z.string().nullable(),
    nextDate: z.string(),
    nextText: z.string().trim().max(255, "Keep the next step under 255 characters."),
  })
  .refine((values) => !values.nextText || values.nextDate, {
    path: ["nextDate"],
    message: "Pick a day for the next action.",
  });

export type CandidateStepValues = z.infer<typeof candidateStepSchema>;

/** PUT court: every field optional (a partial update). */
export const courtSchema = z.object({
  citationNumber: z.string(),
  citationAmount: z.string(),
  courtName: z.string(),
  courtAt: z.string(),
  lawyerContactUuid: z.string().nullable(),
  feeAmount: z.string(),
  feeType: z.enum(["", "flat", "hourly"]),
  feePaidBy: z.enum(["", "company", "driver"]),
});

export type CourtValues = z.infer<typeof courtSchema>;

/** "Save the result": only the outcome is required; the date and the papers may stay empty. */
export const courtResultSchema = z.object({
  outcome: z.string().min(1, "Choose the court result."),
  decidedOn: z.string(),
});

export type CourtResultValues = z.infer<typeof courtResultSchema>;

/** Reconsideration: `whats_new` 20+ characters and a file. */
export const WHATS_NEW_MIN_LENGTH = 20;

export const reconsiderationSchema = z.object({
  whatsNew: z.string().trim().min(WHATS_NEW_MIN_LENGTH, "Say what’s new in a sentence or two."),
  file: z.custom<File | null>((value) => value instanceof File, "Attach the new evidence."),
});

export type ReconsiderationValues = z.infer<typeof reconsiderationSchema>;

/** "I filed it": the request number DataQs gave, so Rooler can watch for the decision. */
export const dataqsFiledSchema = z.object({
  number: z.string().trim().min(1, "Enter the request number DataQs gave you."),
});

export type DataqsFiledValues = z.infer<typeof dataqsFiledSchema>;

/** The request text, edited before (or as) it is filed: it can't be empty. */
export const requestTextSchema = z.object({
  text: z.string().trim().min(1, "The request needs its text."),
});

export type RequestTextValues = z.infer<typeof requestTextSchema>;

/** The detail page's team-note composer: a note can't be empty. */
export const disputeNoteSchema = z.object({
  note: z.string().trim().min(1, "Write the note first."),
});

export type DisputeNoteValues = z.infer<typeof disputeNoteSchema>;

const pad = (n: number) => String(n).padStart(2, "0");

/** An ISO instant → the `YYYY-MM-DDTHH:MM` local value `DateTimeField` edits. */
export const toLocalDateTimeValue = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** `YYYY-MM-DDTHH:MM` (local) → an ISO instant; null when blank. */
export const fromLocalDateTimeValue = (value: string): string | null => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/**
 * PUT court is a partial update: send only what the user changed, so an
 * untouched lawyer the form couldn't prefill is never cleared.
 */
export const buildCourtUpdate = (values: CourtValues, initial: CourtValues): CourtUpdate => {
  const body: CourtUpdate = {};
  const changed = <K extends keyof CourtValues>(key: K) => values[key] !== initial[key];
  if (changed("citationNumber")) body.citation_number = blankToNull(values.citationNumber);
  if (changed("citationAmount")) body.citation_amount = blankToNull(values.citationAmount);
  if (changed("courtName")) body.court_name = blankToNull(values.courtName);
  if (changed("courtAt")) body.court_at = fromLocalDateTimeValue(values.courtAt);
  if (changed("lawyerContactUuid")) body.lawyer_contact_uuid = values.lawyerContactUuid;
  if (changed("feeAmount")) body.fee_amount = blankToNull(values.feeAmount);
  if (changed("feeType")) body.fee_type = values.feeType || null;
  if (changed("feePaidBy")) body.fee_paid_by = values.feePaidBy || null;
  return body;
};
