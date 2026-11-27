import type { ReferralStep } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";

const BONUS_PLACEHOLDER = "{bonus}";

/**
 * The referral steps as referrers read them: the backend derives them from the saved
 * payout settings and leaves `{bonus}` in the text, filled here from the saved
 * `bonus_amount` ("$500.00"; "the bonus" while no amount is set).
 */
export const fillReferralSteps = (
  steps: readonly ReferralStep[] | null | undefined,
  bonusAmount: string | null | undefined,
): ReferralStep[] => {
  const amount = bonusAmount?.trim() ?? "";
  const bonus =
    amount !== "" && Number.isFinite(Number(amount)) ? formatMoney(amount) : "the bonus";
  const fill = (text: string) => text.replaceAll(BONUS_PLACEHOLDER, bonus);
  return (steps ?? []).map((step) => ({
    title: fill(step.title),
    description: fill(step.description),
  }));
};
