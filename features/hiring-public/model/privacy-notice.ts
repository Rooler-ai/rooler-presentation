/** The link text when the notice comes without a title. */
export const PRIVACY_NOTICE_FALLBACK_TITLE = "How we use your information";

/** The public page that shows a company's privacy notice (no login, outside the tenant shell). */
export const quickApplyPrivacyNoticeHref = (companyUuid: string): string =>
  `/hiring/apply/${encodeURIComponent(companyUuid)}/privacy-notice`;

/** A notice body as paragraphs: split on blank lines, single line breaks kept inside one. */
export const noticeParagraphs = (body: string | null | undefined): string[] =>
  (body ?? "")
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
