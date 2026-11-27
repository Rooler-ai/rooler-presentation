/**
 * The previous employer's answer page (`/hiring/pev-response/{token}`, backend
 * `app/hr/hiring/public/pev_employer.py`): which questions the page asks, the
 * windows they cover and the multipart body it submits. The rules mirror the
 * backend's `services/pev_employer_rules.py` — the backend stays the judge
 * (its 422 names the `field`), these only decide what is on screen and catch
 * the obvious before a send.
 */
import { z } from "zod";

import type {
  BodyHrHiringPublicSubmitPevEmployerAnswer,
  PevEmployerSummary,
} from "@/shared/api/generated/models";

export type {
  PevEmployerCodeSent,
  PevEmployerPage,
  PevEmployerSession,
  PevEmployerSubmitted,
  PevEmployerSummary,
} from "@/shared/api/generated/models";

/** The header the page session rides in (summary, submit, the two PDFs). */
export const PEV_SESSION_HEADER = "X-Page-Session";
/** A code lives 15 minutes; a new one can be asked for once a minute. */
export const PEV_CODE_TTL_MS = 15 * 60 * 1000;
export const PEV_CODE_COOLDOWN_MS = 60 * 1000;
export const PEV_CODE_LENGTH = 6;
/** Uploads: PDF, JPG or PNG (backend `documents_rules.check_upload`). */
export const PEV_UPLOAD_ACCEPT = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
];

/** The four 40.25 yes / no questions — fixed form keys; the labels come from the summary. */
export const PEV_DA_KEYS = [
  "alcohol_tests_0_04_or_higher",
  "verified_positive_drug_tests",
  "refusals",
  "other_violations",
] as const;
export type PevDaKey = (typeof PEV_DA_KEYS)[number];

/** "Another DOT agency" (backend `OTHER_AGENCIES`). */
export const PEV_OTHER_AGENCIES = ["faa", "fta", "fra", "phmsa", "uscg"] as const;

export type YesNo = "" | "yes" | "no";

export type PevAccidentValues = {
  occurred_on: string;
  city: string;
  state: string;
  injuries: string;
  fatalities: string;
  hazmat_release: YesNo;
  note: string;
};

/** Field names are the backend's form keys, so a 422's `field` maps straight onto them. */
export type PevAnswerValues = {
  mode: "form" | "upload";
  worked: "" | "yes" | "no_record";
  dates_correct: YesNo;
  employed_from: string;
  employed_to: string;
  position_correct: YesNo;
  position: string;
  dot_agency: "" | "fmcsa" | "other_dot" | "none";
  other_agency: string;
  accidents_none: boolean;
  accidents: PevAccidentValues[];
  alcohol_tests_0_04_or_higher: YesNo;
  verified_positive_drug_tests: YesNo;
  refusals: YesNo;
  other_violations: YesNo;
  note: string;
  responder_name: string;
  responder_title: string;
  responder_contact: string;
  authorized: boolean;
  signature: string;
  attachment: File | null;
  return_to_duty_file: File | null;
  employer_form: File | null;
};

export const EMPTY_ACCIDENT: PevAccidentValues = {
  occurred_on: "",
  city: "",
  state: "",
  injuries: "",
  fatalities: "",
  hazmat_release: "",
  note: "",
};

export const emptyPevAnswer = (): PevAnswerValues => ({
  mode: "form",
  worked: "",
  dates_correct: "",
  employed_from: "",
  employed_to: "",
  position_correct: "",
  position: "",
  dot_agency: "",
  other_agency: "",
  accidents_none: false,
  accidents: [],
  alcohol_tests_0_04_or_higher: "",
  verified_positive_drug_tests: "",
  refusals: "",
  other_violations: "",
  note: "",
  responder_name: "",
  responder_title: "",
  responder_contact: "",
  authorized: false,
  signature: "",
  attachment: null,
  return_to_duty_file: null,
  employer_form: null,
});

/** What the questions depend on — the slice of the summary the rules read. */
export type PevAnswerContext = {
  fromMonth: string | null;
  toMonth: string | null;
  applicationDate: string | null;
  daWindow: { start: string | null; end: string | null };
  employerName: string;
};

export const pevAnswerContext = (summary: PevEmployerSummary): PevAnswerContext => ({
  fromMonth: summary.claim.from_month ?? null,
  toMonth: summary.claim.to_month ?? null,
  applicationDate: summary.application_date ?? null,
  daWindow: { start: summary.da_window.start ?? null, end: summary.da_window.end ?? null },
  employerName: summary.employer_name,
});

/* ── dates ─────────────────────────────────────────────────────────────────── */

const YM = /^(\d{4})-(\d{1,2})$/;

const parseYm = (ym: string | null | undefined): { year: number; month: number } | null => {
  const match = YM.exec((ym ?? "").trim().slice(0, 7));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? { year, month } : null;
};

const iso = (year: number, month: number, day: number) =>
  `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** "2024-02" → "2024-02-01". */
export const monthStart = (ym: string | null | undefined): string | null => {
  const m = parseYm(ym);
  return m ? iso(m.year, m.month, 1) : null;
};

/** "2024-02" → "2024-02-29". */
export const monthEnd = (ym: string | null | undefined): string | null => {
  const m = parseYm(ym);
  if (!m) return null;
  const last = new Date(Date.UTC(m.year, m.month, 0)).getUTCDate();
  return iso(m.year, m.month, last);
};

/** `date.replace(year=year - n)`, Feb 29 → Feb 28. */
const yearsBefore = (isoDate: string, years: number): string => {
  const [y, m, d] = isoDate.split("-").map(Number) as [number, number, number];
  const year = y - years;
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return iso(year, m, Math.min(d, last));
};

/** 391.23(d)(2): accidents in the 3 years before the application date. */
const ACCIDENT_YEARS = 3;

/**
 * The accident window: 3 years before the application date, up to the end of the
 * employment (the corrected end month when the employer changes it), never past
 * the application date. Open-ended without an application date.
 */
export function accidentWindow(
  applicationDate: string | null,
  employedTo: string | null,
): { start: string | null; end: string | null } {
  if (!applicationDate) return { start: null, end: null };
  const start = yearsBefore(applicationDate, ACCIDENT_YEARS);
  const end = employedTo ? monthEnd(employedTo) : null;
  return { start, end: end && end < applicationDate ? end : applicationDate };
}

/** Employment months (no end = still there) overlap [start, end]; unknown dates count as overlapping. */
export function overlaps(
  fromMonth: string | null,
  toMonth: string | null,
  start: string | null,
  end: string | null,
): boolean {
  if (!start || !end) return true;
  const a = monthStart(fromMonth);
  const b = toMonth ? monthEnd(toMonth) : null;
  if (a && a > end) return false;
  if (b && b < start) return false;
  return true;
}

/* ── which questions are asked ─────────────────────────────────────────────── */

type Asked = Pick<
  PevAnswerValues,
  | "mode"
  | "worked"
  | "dates_correct"
  | "employed_from"
  | "employed_to"
  | "dot_agency"
  | "other_agency"
>;

/** The employment the answer stands on: the claim when the dates are right, else what was typed. */
export function effectiveEmployment(values: Asked, ctx: PevAnswerContext) {
  return values.dates_correct === "no"
    ? { from: values.employed_from || null, to: values.employed_to || null }
    : { from: ctx.fromMonth, to: ctx.toMonth };
}

/** The agency the answer names: fmcsa, one of the other DOT agencies, none — or null while unpicked. */
export function resolvedAgency(values: Asked): string | null {
  if (values.dot_agency === "other_dot") {
    return (PEV_OTHER_AGENCIES as readonly string[]).includes(values.other_agency)
      ? values.other_agency
      : null;
  }
  return values.dot_agency || null;
}

const answersOnPage = (values: Asked) => values.mode === "form" && values.worked === "yes";

/** Accidents: a DOT job the person worked (FMCSA included). */
export function accidentsAsked(values: Asked): boolean {
  return answersOnPage(values) && values.dot_agency !== "" && values.dot_agency !== "none";
}

/** 40.25 questions: another DOT agency (not FMCSA) and the employment inside the 2-year window. */
export function daAsked(values: Asked, ctx: PevAnswerContext): boolean {
  if (!answersOnPage(values)) return false;
  const agency = resolvedAgency(values);
  if (!agency || !(PEV_OTHER_AGENCIES as readonly string[]).includes(agency)) return false;
  const { from, to } = effectiveEmployment(values, ctx);
  return overlaps(from, to, ctx.daWindow.start, ctx.daWindow.end);
}

/** The accident window for the answer as it stands (the end follows a corrected end month). */
export function answerAccidentWindow(values: Asked, ctx: PevAnswerContext) {
  return accidentWindow(ctx.applicationDate, effectiveEmployment(values, ctx).to);
}

/* ── the schema ────────────────────────────────────────────────────────────── */

const normName = (value: string) => value.split(/\s+/).filter(Boolean).join(" ").toLowerCase();

const yesNo = z.enum(["", "yes", "no"]);
const fileOrNull = z.custom<File | null>((value) => value === null || value instanceof File);

const accidentSchema = z.object({
  occurred_on: z.string(),
  city: z.string(),
  state: z.string(),
  injuries: z.string(),
  fatalities: z.string(),
  hazmat_release: yesNo,
  note: z.string().max(2000),
});

/**
 * The answer form's schema — the backend's `build_answer` refusals, worded as it
 * words them, on the questions the page shows.
 */
export function pevAnswerSchema(ctx: PevAnswerContext, labels: Partial<Record<PevDaKey, string>>) {
  return z
    .object({
      mode: z.enum(["form", "upload"]),
      worked: z.enum(["", "yes", "no_record"]),
      dates_correct: yesNo,
      employed_from: z.string(),
      employed_to: z.string(),
      position_correct: yesNo,
      position: z.string().max(120),
      dot_agency: z.enum(["", "fmcsa", "other_dot", "none"]),
      other_agency: z.string(),
      accidents_none: z.boolean(),
      accidents: z.array(accidentSchema),
      alcohol_tests_0_04_or_higher: yesNo,
      verified_positive_drug_tests: yesNo,
      refusals: yesNo,
      other_violations: yesNo,
      note: z.string().max(2000),
      responder_name: z.string().max(120),
      responder_title: z.string().max(120),
      responder_contact: z.string().max(255),
      authorized: z.boolean(),
      signature: z.string().max(120),
      attachment: fileOrNull,
      return_to_duty_file: fileOrNull,
      employer_form: fileOrNull,
    })
    .superRefine((v, issue) => {
      const fail = (path: (string | number)[], message: string) =>
        issue.addIssue({ code: "custom", path, message });

      if (v.mode === "upload") {
        if (!v.employer_form) fail(["employer_form"], "Upload your completed form.");
      } else if (!v.worked) {
        fail(["worked"], "Say whether the driver worked for you.");
      } else if (v.worked === "yes") {
        if (!v.dates_correct) fail(["dates_correct"], "Say whether the dates are right.");
        if (v.dates_correct === "no") {
          if (!monthStart(v.employed_from))
            fail(["employed_from"], "Enter the date the driver started.");
          else if (v.employed_to && v.employed_to < v.employed_from) {
            fail(["employed_to"], "The end date is before the start date.");
          }
        }
        if (!v.position_correct) fail(["position_correct"], "Say whether the position is right.");
        if (v.position_correct === "no" && !v.position.trim())
          fail(["position"], "Enter the position.");
        if (!v.dot_agency) fail(["dot_agency"], "Say whether it was a DOT-regulated driving job.");
        if (v.dot_agency === "other_dot" && !resolvedAgency(v)) {
          fail(["other_agency"], "Choose the DOT agency.");
        }

        if (accidentsAsked(v)) {
          if (v.accidents_none && v.accidents.length > 0) {
            fail(["accidents"], 'You chose "None" and also listed accidents. Choose one.');
          } else if (!v.accidents_none && v.accidents.length === 0) {
            fail(["accidents"], 'List each accident, or choose "None".');
          }
          if (!v.accidents_none) {
            const window = answerAccidentWindow(v, ctx);
            v.accidents.forEach((accident, index) => {
              const at = (key: keyof PevAccidentValues) => ["accidents", index, key];
              if (!accident.occurred_on) fail(at("occurred_on"), "Enter the date.");
              else if (
                window.start &&
                window.end &&
                (accident.occurred_on < window.start || accident.occurred_on > window.end)
              ) {
                fail(at("occurred_on"), "The date is outside the window shown.");
              }
              if (!accident.city.trim()) fail(at("city"), "Enter the city.");
              if (!/^[A-Za-z]{2}$/.test(accident.state.trim())) {
                fail(at("state"), "Enter the 2-letter state.");
              }
              if (!/^\d+$/.test(accident.injuries.trim())) {
                fail(at("injuries"), "Enter the number of people injured, 0 if none.");
              }
              if (!/^\d+$/.test(accident.fatalities.trim())) {
                fail(at("fatalities"), "Enter the number of deaths, 0 if none.");
              }
              if (!accident.hazmat_release) {
                fail(at("hazmat_release"), "Say whether hazardous materials were released.");
              }
            });
          }
        }

        if (daAsked(v, ctx)) {
          for (const key of PEV_DA_KEYS) {
            if (!v[key]) fail([key], `Answer yes or no${labels[key] ? `: ${labels[key]}` : ""}.`);
          }
          if (PEV_DA_KEYS.some((key) => v[key] === "yes") && !v.return_to_duty_file) {
            fail(
              ["return_to_duty_file"],
              "You answered yes to a drug and alcohol question. Upload the return-to-duty documents.",
            );
          }
        }
      }

      // Who is answering — both modes.
      if (!v.responder_name.trim()) fail(["responder_name"], "Enter your name.");
      if (!v.responder_title.trim()) fail(["responder_title"], "Enter your title.");
      if (!v.authorized) {
        fail(["authorized"], `Confirm you're authorized to answer for ${ctx.employerName}.`);
      }
      if (!v.signature.trim()) fail(["signature"], "Type your name to sign.");
      else if (normName(v.signature) !== normName(v.responder_name)) {
        fail(["signature"], "The signature must match your name exactly as typed above.");
      }
    });
}

/* ── the multipart body ────────────────────────────────────────────────────── */

const blankToNull = (value: string) => value.trim() || null;

/** Only what the page asked goes out — a hidden question is never answered by a stale value. */
export function toPevSubmitBody(
  v: PevAnswerValues,
  ctx: PevAnswerContext,
): BodyHrHiringPublicSubmitPevEmployerAnswer {
  const body: BodyHrHiringPublicSubmitPevEmployerAnswer = {
    mode: v.mode,
    note: blankToNull(v.note),
    responder_name: v.responder_name.trim(),
    responder_title: v.responder_title.trim(),
    // Empty = the request's contact email (the backend fills it in).
    responder_contact: blankToNull(v.responder_contact),
    authorized: v.authorized ? "true" : "false",
    signature: v.signature.trim(),
    attachment: v.attachment,
  };
  if (v.mode === "upload") return { ...body, employer_form: v.employer_form };

  body.worked = v.worked || null;
  if (v.worked !== "yes") return body;

  body.dates_correct = v.dates_correct || null;
  if (v.dates_correct === "no") {
    body.employed_from = blankToNull(v.employed_from);
    body.employed_to = blankToNull(v.employed_to);
  }
  body.position_correct = v.position_correct || null;
  if (v.position_correct === "no") body.position = blankToNull(v.position);
  body.dot_agency = v.dot_agency || null;
  if (v.dot_agency === "other_dot") body.other_agency = v.other_agency || null;

  if (accidentsAsked(v)) {
    body.accidents_none = v.accidents_none ? "true" : "false";
    body.accidents = JSON.stringify(
      v.accidents_none
        ? []
        : v.accidents.map((a) => ({
            occurred_on: a.occurred_on,
            city: a.city.trim(),
            state: a.state.trim().toUpperCase(),
            injuries: Number(a.injuries.trim()),
            fatalities: Number(a.fatalities.trim()),
            hazmat_release: a.hazmat_release === "yes",
            note: a.note.trim() || null,
          })),
    );
  }
  if (daAsked(v, ctx)) {
    for (const key of PEV_DA_KEYS) body[key] = v[key] || null;
    if (PEV_DA_KEYS.some((key) => v[key] === "yes"))
      body.return_to_duty_file = v.return_to_duty_file;
  }
  return body;
}

/** A 422's `field` (`accidents[0].occurred_on`) as the form path (`accidents.0.occurred_on`). */
export const pevFieldPath = (field: string): string => field.replace(/\[(\d+)\]/g, ".$1");

/** The cooldown left before a new code may be asked for, from the live code's expiry. */
export function codeCooldownLeftMs(codeExpiresAt: string | null | undefined, now: number): number {
  if (!codeExpiresAt) return 0;
  const sentAt = new Date(codeExpiresAt).getTime() - PEV_CODE_TTL_MS;
  if (Number.isNaN(sentAt)) return 0;
  return Math.max(0, sentAt + PEV_CODE_COOLDOWN_MS - now);
}
