import { z } from "zod";

// Deep: the barrel pulls the UI into vitest graphs.
import { SOP_LANGUAGE_RE, sopLanguageLabel } from "@/entities/sop/lib/languages";
import type { SopDetail, SopTranslationRow } from "@/entities/sop/model";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";

/**
 * A typed language code as the backend keeps it: "PT-br" → "pt-BR", "Ru " →
 * "ru". `null` when it isn't a code (`xx` or `xx-YY`).
 */
export function normalizeSopLanguageCode(raw: string): string | null {
  const [lang = "", region, ...rest] = raw.trim().split(/[-_]/);
  if (rest.length > 0) return null;
  const code = region ? `${lang.toLowerCase()}-${region.toUpperCase()}` : lang.toLowerCase();
  return SOP_LANGUAGE_RE.test(code) ? code : null;
}

/** Where a refused "Add a translation" is said (backend handoff 22, "Errors"). */
export type TranslationStartProblem =
  /** 409 "There is already a Russian draft. Open it, or start over." → "Open it" / "Start over". */
  | { kind: "exists"; message: string }
  /** 502: the AI couldn't draft it → the sentence and "Try again". */
  | { kind: "ai_failed"; message: string }
  /** Another 409 (someone is editing it, "Publish the SOP first…") or a 422: in the dialog, as sent. */
  | { kind: "form"; message: string }
  | { kind: "toast" };

export function translationStartProblem(error: unknown): TranslationStartProblem {
  const status = httpStatusOf(error);
  if (status === 409) {
    const message = getApiErrorMessage(error, "This translation can't be started now.");
    if (/already an? .*draft/i.test(message)) return { kind: "exists", message };
    return { kind: "form", message };
  }
  if (status === 422) {
    return { kind: "form", message: getApiErrorMessage(error, "Check the language.") };
  }
  if (status === 502) {
    return {
      kind: "ai_failed",
      message: getApiErrorMessage(
        error,
        "The AI couldn't draft it. Try again, or translate it by hand.",
      ),
    };
  }
  return { kind: "toast" };
}

/** One choice of the Read tab's language switcher. */
export interface SopLanguageChoice {
  code: string;
  label: string;
  source: boolean;
  /** An editor's "behind" badge: the translation was made from an older version. */
  behind: boolean;
}

/**
 * The read's `languages` (the source first, as the backend sends them) with
 * their names; the source is listed even when the read leaves it out, and a
 * translation that is behind (`translations`, editors only) says so.
 */
export function sopLanguageChoices(
  sop: Pick<SopDetail, "languages" | "source_language" | "translations">,
): SopLanguageChoice[] {
  const behind = new Set(
    (sop.translations ?? []).filter((row) => row.behind).map((row) => row.language),
  );
  const codes = [sop.source_language, ...(sop.languages ?? [])].filter(
    (code, index, all): code is string => Boolean(code) && all.indexOf(code) === index,
  );
  return codes.map((code) => ({
    code,
    label: sopLanguageLabel(code),
    source: code === sop.source_language,
    behind: behind.has(code),
  }));
}

/** "From version 2 · revision 3 · AI draft reviewed by Dana Ortiz" for a Translations row. */
export function sopTranslationRowDetail(row: SopTranslationRow): string {
  const parts = [`From version ${row.translated_from_version}`];
  if (row.revision > 1) parts.push(`revision ${row.revision}`);
  if (row.origin === "ai_draft_reviewed") {
    parts.push(row.reviewed_by ? `AI draft reviewed by ${row.reviewed_by}` : "AI draft, reviewed");
  }
  return parts.join(" · ");
}

/** The language select's "another language" choice: the code is typed. */
export const SOP_OTHER_LANGUAGE = "other";

export const addSopTranslationFormSchema = z
  .object({
    language: z.string().min(1, "Pick the language."),
    other: z.string().trim(),
    with_ai: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.language === SOP_OTHER_LANGUAGE && !normalizeSopLanguageCode(values.other)) {
      ctx.addIssue({
        code: "custom",
        path: ["other"],
        message: "Use a language code like ro or pt-BR.",
      });
    }
  });
export type AddSopTranslationFormValues = z.infer<typeof addSopTranslationFormSchema>;

/** The code the form names: a listed one, or the typed one normalized. */
export const addSopTranslationLanguage = (values: AddSopTranslationFormValues): string | null =>
  values.language === SOP_OTHER_LANGUAGE ? normalizeSopLanguageCode(values.other) : values.language;
