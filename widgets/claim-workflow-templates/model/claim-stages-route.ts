import { isEditableTemplateKind, type EditableTemplateKind } from "./template-form";

/** Administration › Safety › Claim stages: one claim kind's template per `?kind=`. */
export const CLAIM_STAGES_KIND_PARAM = "kind";

/** `/company-settings/claim-stages[?kind=…]` (app-relative — `ScopedLink` adds the organization) — the editable kinds only. */
export const claimStagesHref = (kind?: string | null): string => {
  const base = `/company-settings/claim-stages`;
  return kind && isEditableTemplateKind(kind)
    ? `${base}?${CLAIM_STAGES_KIND_PARAM}=${encodeURIComponent(kind)}`
    : base;
};

/**
 * The kind the page shows: the `?kind=` one when the list has it and a company
 * may edit it, else the list's first editable kind; null while nothing fits.
 */
export const pickTemplateKind = (
  kinds: readonly { kind: string }[],
  requested: string | null | undefined,
): EditableTemplateKind | null => {
  const editable = kinds.map((t) => t.kind).filter(isEditableTemplateKind);
  if (requested && editable.includes(requested as EditableTemplateKind)) {
    return requested as EditableTemplateKind;
  }
  return editable[0] ?? null;
};
