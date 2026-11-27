import { z } from "zod";

/** "Turn the hold on" — the reason is optional. */
export const startHoldSchema = z.object({
  reason: z.string().trim(),
});
export type StartHoldValues = z.infer<typeof startHoldSchema>;

/** "Release the hold" — both fields are required by the backend, with these words. */
export const releaseHoldSchema = z.object({
  approvedBy: z.string().trim().min(1, "Enter who approved the release (normally counsel)."),
  reason: z.string().trim().min(1, "Say why the hold can be released."),
});
export type ReleaseHoldValues = z.infer<typeof releaseHoldSchema>;

/** "Add a record": any type, a file and an optional title — the dialog's own words. */
export const addRecordSchema = z.object({
  type: z.string().min(1, "Choose what kind of record it is."),
  title: z.string().trim(),
  file: z.custom<File | null>((value) => value instanceof File, "Choose a file."),
  /** "Shared with": `SHARED_WITH_WHOLE_FILE` or a matter's uuid (`lib/shared-with`). */
  sharedWith: z.string(),
});
export type AddRecordValues = z.infer<typeof addRecordSchema>;

/** "Note as requested": a record asked for and not received yet. */
export const requestRecordSchema = z.object({
  type: z.string().min(1, "Choose what kind of record it is."),
  requestedFrom: z.string().trim(),
  title: z.string().trim(),
  /** "Shared with": `SHARED_WITH_WHOLE_FILE` or a matter's uuid (`lib/shared-with`). */
  sharedWith: z.string(),
});
export type RequestRecordValues = z.infer<typeof requestRecordSchema>;

/** The preventability review's "What happened": empty (Rooler writes it) or this long. */
export const MATTER_NOTE_MIN = 20;

/**
 * "Add a matter": title and owner (`""` = the file owner), plus the direction
 * and the truck/trailer the damage is to (physical damage), the note (the
 * preventability review) or the driver who was hurt (driver injury) — the kind
 * and the stages live beside the form. The driver is required only when the
 * file has none, which the dialog checks on submit.
 */
export const addMatterSchema = z.object({
  title: z.string().trim(),
  owner: z.string(),
  direction: z.enum(["recovery", "own"]),
  /** Physical damage (handoff 12 §7): picks the deductible. Left unset, the driver's share asks later. */
  damageTo: z.enum(["truck", "trailer"]).nullable(),
  /** Driver injury: the driver's uuid, `""` = the file's driver (handoff 32 §11). */
  driverUuid: z.string(),
  note: z
    .string()
    .trim()
    .refine((v) => v === "" || v.length >= MATTER_NOTE_MIN, {
      message: `Describe what happened in at least ${MATTER_NOTE_MIN} characters.`,
    }),
});
export type AddMatterValues = z.infer<typeof addMatterSchema>;
