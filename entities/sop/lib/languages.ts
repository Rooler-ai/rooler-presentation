import type { QueryScope } from "@/shared/api/create-query-keys";

import { sopKeys } from "../api/query-keys";
import type { SopDetail } from "../model/types";

/** The languages "Add a translation" offers first; any code is accepted (backend handoff 22). */
export const SOP_COMMON_TRANSLATION_LANGUAGES = [
  "es",
  "ru",
  "uk",
  "pl",
  "pt",
  "fr",
  "de",
  "zh",
] as const;

/** A language code as the backend keeps it: `xx` or `xx-YY` (`DraftSave.language`, 2–10 characters). */
export const SOP_LANGUAGE_RE = /^[a-z]{2}(-[A-Z]{2})?$/;

let displayNames: Intl.DisplayNames | null | undefined;

/** "ru" → "Russian", "pt-BR" → "Brazilian Portuguese"; the code itself when the runtime can't name it. */
export function sopLanguageLabel(code: string | null | undefined): string {
  if (!code) return "";
  if (displayNames === undefined) {
    try {
      displayNames = new Intl.DisplayNames(["en"], { type: "language" });
    } catch {
      // No Intl.DisplayNames in this runtime: the codes are shown as they are.
      displayNames = null;
    }
  }
  try {
    return displayNames?.of(code) ?? code;
  } catch {
    // A code Intl refuses (not BCP 47): shown as typed.
    return code;
  }
}

/**
 * The language a reader asked for (`?lang=`), as the request sends it: none
 * when it is the SOP's own language (the plain read is the source), or when
 * it isn't a language code at all.
 */
export function sopRequestedLanguage(
  requested: string | null | undefined,
  sourceLanguage: string | null | undefined,
): string | null {
  const code = requested?.trim();
  if (!code || !SOP_LANGUAGE_RE.test(code)) return null;
  return code === sourceLanguage ? null : code;
}

/** True when the read's text is in another language than the SOP's own. */
export const isSopTranslatedRead = (sop: Pick<SopDetail, "language" | "source_language">) =>
  Boolean(sop.language) && sop.language !== sop.source_language;

/**
 * Where a write's answer (`SopDetail`) belongs in the cache: the plain read
 * when it is in the SOP's own language, else the read in its language — a
 * published translation or an acknowledgment given in Russian answers in
 * Russian, which must not replace the source text.
 */
export const sopReadKeyFor = (
  scopeKey: QueryScope,
  sop: Pick<SopDetail, "uuid" | "language" | "source_language">,
) =>
  isSopTranslatedRead(sop)
    ? sopKeys.inLanguage(scopeKey, sop.uuid, sop.language as string)
    : sopKeys.detail(scopeKey, sop.uuid);
