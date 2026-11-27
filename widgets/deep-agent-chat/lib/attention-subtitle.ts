import type { DeepAttentionItem } from "@/features/deep-agent";
import { COMPANY_BADGE_EMPTY_LABEL } from "@/shared/ui/company-badge";

/**
 * A "Needs attention" row's second line: the subject, then — while the
 * selection spans several companies — the row's company, so two companies'
 * "Load L-123 is late" rows can be told apart. A row with no company is
 * organization-level (candidate reminders, pool documents).
 */
export const attentionSubtitle = (
  item: Pick<DeepAttentionItem, "subtitle" | "company">,
  showCompany: boolean,
): string => {
  if (!showCompany) return item.subtitle;
  const company = item.company?.name?.trim() || COMPANY_BADGE_EMPTY_LABEL.organization;
  return item.subtitle ? `${item.subtitle} · ${company}` : company;
};
