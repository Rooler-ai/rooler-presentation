import { z } from "zod";

/**
 * Fleet › Insurance › Add coverage › Upload COI (`docs/guides/fleet/06`,
 * "Certificates (ACORD 25)"): the certificate upload and the review that
 * confirms the lines a person accepts. The rules the backend answers 422 for
 * live here too, so the form says it before the round trip — the server's
 * sentence wins if they drift.
 */

/** The backend's cap for an insurance document upload (guide 06). */
export const INSURANCE_CERTIFICATE_MAX_BYTES = 20 * 1024 * 1024;

/** "Writes to": Rooler's own rule (same policy number, else the one active coverage). */
export const CERTIFICATE_TARGET_AUTO = "auto";
/** "Writes to": a new coverage of the line's kind, even where Rooler would match one (`create_new`). */
export const CERTIFICATE_TARGET_NEW = "new";

/** "2500", "2500.5", "1,000,000.00", "$2,500" — money is sent as a decimal string. */
const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;
const stripMoney = (value: string) => value.replace(/[$,\s]/g, "");
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** NAIC company codes are five digits; a few older ones print fewer. */
const NAIC_PATTERN = /^\d{1,6}$/;

const isPdfOrImage = (file: Blob): boolean => {
  if (file.type === "application/pdf" || file.type.startsWith("image/")) return true;
  const name = file instanceof File ? file.name : "";
  return /\.(pdf|png|jpe?g|gif|webp|heic|heif|tiff?|bmp)$/i.test(name);
};

const isMoneyOrEmpty = (value: string) =>
  value.trim() === "" || MONEY_PATTERN.test(stripMoney(value.trim()));

// ── Upload ────────────────────────────────────────────────────────────────

export const insuranceCertificateUploadFormSchema = z
  .object({
    file: z.custom<File | null>((value) => value === null || value instanceof Blob),
  })
  .superRefine((values, ctx) => {
    if (!(values.file instanceof Blob)) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "Choose the certificate to upload" });
      return;
    }
    if (values.file.size === 0) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "The file is empty" });
    }
    if (values.file.size > INSURANCE_CERTIFICATE_MAX_BYTES) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "The file is larger than 20 MB" });
    }
    if (!isPdfOrImage(values.file)) {
      ctx.addIssue({
        code: "custom",
        path: ["file"],
        message: "Upload the certificate as a PDF or a photo",
      });
    }
  });

export type InsuranceCertificateUploadFormValues = z.infer<
  typeof insuranceCertificateUploadFormSchema
>;

// ── One line of the certificate ───────────────────────────────────────────

export const insuranceCertificateLineSchema = z
  .object({
    /** "Add this coverage" — only ticked lines are sent. */
    include: z.boolean(),
    /** Rooler's coverage kind, as read (not edited). */
    kind: z.string(),
    /** {@link CERTIFICATE_TARGET_AUTO}, {@link CERTIFICATE_TARGET_NEW} or a coverage uuid. */
    target: z.string(),
    insurer_name: z.string().trim(),
    naic_number: z.string().trim(),
    policy_number: z.string().trim(),
    effective_from: z.string().trim(),
    effective_to: z.string().trim(),
    /** One row per limit printed (ACORD 25 key → amount). */
    limits: z.array(z.object({ key: z.string(), value: z.string().trim() })),
    deductible: z.string().trim(),
    /** Auto liability: what the checked boxes suggest — sent only with `use_schedule`. */
    schedule_suggestion: z.union([z.literal("listed"), z.literal("all_owned"), z.literal("")]),
    use_schedule: z.boolean(),
    covers_units: z.union([
      z.literal("trucks"),
      z.literal("trailers"),
      z.literal("both"),
      z.literal(""),
    ]),
    /** Set by the screen: the line makes / leaves a coverage `listed` whose window was never confirmed. */
    needs_window: z.boolean(),
    newly_acquired_days: z.string().trim(),
    newly_acquired_confirmed: z.boolean(),
  })
  .superRefine((values, ctx) => {
    // An unticked line is not sent: nothing on it is checked.
    if (!values.include) return;
    if (values.naic_number !== "" && !NAIC_PATTERN.test(values.naic_number)) {
      ctx.addIssue({
        code: "custom",
        path: ["naic_number"],
        message: "NAIC # is digits, e.g. 20079",
      });
    }
    values.limits.forEach((limit, index) => {
      if (!isMoneyOrEmpty(limit.value)) {
        ctx.addIssue({
          code: "custom",
          path: ["limits", index, "value"],
          message: "The limit must be an amount, e.g. 1000000",
        });
      }
    });
    if (!isMoneyOrEmpty(values.deductible)) {
      ctx.addIssue({
        code: "custom",
        path: ["deductible"],
        message: "Deductible must be an amount, e.g. 2500",
      });
    }
    // `create_new` needs an insurer: the one read prefills the field.
    if (values.target === CERTIFICATE_TARGET_NEW && values.insurer_name === "") {
      ctx.addIssue({
        code: "custom",
        path: ["insurer_name"],
        message: "Name the insurer to add this coverage",
      });
    }
    // ISO dates compare as strings.
    if (
      values.effective_from !== "" &&
      values.effective_to !== "" &&
      values.effective_to < values.effective_from
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["effective_to"],
        message: "The expiry can't be before the effective date",
      });
    }
    if (values.needs_window) {
      const days = Number(values.newly_acquired_days);
      if (values.newly_acquired_days === "" || !Number.isInteger(days) || days < 1 || days > 365) {
        ctx.addIssue({
          code: "custom",
          path: ["newly_acquired_days"],
          message: "A listed coverage needs its newly-acquired window (1–365 days)",
        });
      }
      if (!values.newly_acquired_confirmed) {
        ctx.addIssue({
          code: "custom",
          path: ["newly_acquired_confirmed"],
          message: "Check the window against the policy — the certificate doesn't state it",
        });
      }
    }
  });

export type InsuranceCertificateLineValues = z.infer<typeof insuranceCertificateLineSchema>;

// ── The review ────────────────────────────────────────────────────────────

export const insuranceCertificateFormSchema = z
  .object({
    lines: z.array(insuranceCertificateLineSchema),
    /** The producer as the notice contact of the confirmed coverages. */
    notice: z.object({
      use: z.boolean(),
      name: z.string().trim(),
      company_name: z.string().trim(),
      email: z.string().trim(),
      phone: z.string().trim(),
    }),
  })
  .superRefine((values, ctx) => {
    if (!values.lines.some((line) => line.include)) {
      ctx.addIssue({
        code: "custom",
        path: ["lines"],
        message: "Tick at least one coverage to save",
      });
    }
    if (!values.notice.use) return;
    if (values.notice.email === "") {
      ctx.addIssue({
        code: "custom",
        path: ["notice", "email"],
        message: "Unit notices go by email — add the contact's email",
      });
    } else if (!EMAIL_PATTERN.test(values.notice.email)) {
      ctx.addIssue({ code: "custom", path: ["notice", "email"], message: "Check the email" });
    }
    // The backend reuses the insurance contact with this email, else creates one:
    // name, agency and email are all required.
    if (values.notice.name === "") {
      ctx.addIssue({ code: "custom", path: ["notice", "name"], message: "Name the contact" });
    }
    if (values.notice.company_name === "") {
      ctx.addIssue({
        code: "custom",
        path: ["notice", "company_name"],
        message: "Name the agency",
      });
    }
  });

export type InsuranceCertificateFormValues = z.infer<typeof insuranceCertificateFormSchema>;
