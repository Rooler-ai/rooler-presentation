import type { SopDetail, SopVersionBrief } from "../model/types";

/**
 * What a reader sees on an SOP's Read tab:
 * - `current` — a version is in effect (`current_html` is its text);
 * - `upcoming` — nothing in effect yet, a first version takes effect later ("Takes effect {date}");
 * - `empty` — nothing published.
 * `upcoming` is the next version beside the current one (a notice), or the only one.
 */
export type SopReadState =
  | {
      kind: "current";
      html: string;
      version: SopVersionBrief | null;
      upcoming: SopVersionBrief | null;
    }
  | { kind: "upcoming"; upcoming: SopVersionBrief }
  | { kind: "empty" };

export function sopReadState(
  sop: Pick<SopDetail, "current_html" | "current_version" | "upcoming_version">,
): SopReadState {
  const upcoming = sop.upcoming_version ?? null;
  const html = sop.current_html?.trim() ? sop.current_html : null;
  if (sop.current_version || html) {
    return { kind: "current", html: html ?? "", version: sop.current_version ?? null, upcoming };
  }
  if (upcoming) return { kind: "upcoming", upcoming };
  return { kind: "empty" };
}

/** The draft in the SOP's own language, when the caller may see drafts. */
export const sopSourceDraft = (sop: Pick<SopDetail, "drafts" | "source_language">) =>
  sop.drafts?.find((draft) => draft.language === sop.source_language) ?? sop.drafts?.[0] ?? null;

/** The draft in one language (a translation's), when the caller may see drafts. */
export const sopDraftIn = (sop: Pick<SopDetail, "drafts">, language: string) =>
  sop.drafts?.find((draft) => draft.language === language) ?? null;

/** "v3" — a version's short name. */
export const sopVersionLabel = (version: Pick<SopVersionBrief, "number"> | null | undefined) =>
  version ? `v${version.number}` : "";
