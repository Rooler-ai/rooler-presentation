import { cn } from "@/shared/lib/cn";
import { TruncatedText } from "@/shared/ui";

import type { SafetyTone } from "../../model";

/** One card of a warnings banner / its dialog: a title, an optional detail, a tone. */
export interface SafetyWarningItem {
  /** Unique in its list. */
  key: string;
  title: string;
  detail: string | null;
  tone: SafetyTone;
}

/**
 * A warning card's tint by tone: the tone at 10% (red is Figma's #fceded),
 * painted as a background image over the solid surface so the card stays
 * opaque — the banner's stacked cards must not show through the one in front.
 */
const WARNING_TINT: Record<SafetyTone, string> = {
  danger: "from-accent-red/10 to-accent-red/10",
  warning: "from-accent-orange/10 to-accent-orange/10",
  attention: "from-accent-violet/10 to-accent-violet/10",
  info: "from-accent-blue/10 to-accent-blue/10",
  success: "from-accent-green/10 to-accent-green/10",
  neutral: "from-transparent to-transparent",
  muted: "from-transparent to-transparent",
};

/** The card box of a warning (Figma 6982:124833 / 6982:125880): radius 14, hairline border, tint. */
export const warningCardClass = (tone: SafetyTone) =>
  cn("rounded-[14px] border border-line bg-surface bg-linear-to-r", WARNING_TINT[tone]);

/**
 * A warning's text: the title in 14px over its detail in muted 12px. The title
 * keeps to one line; the detail to `detailLines` (one on the banner; a dialog,
 * which is there to show everything, gives it more).
 */
export function WarningCardText({
  warning,
  detailLines = 1,
}: {
  warning: Pick<SafetyWarningItem, "title" | "detail">;
  detailLines?: 1 | 2 | 3;
}) {
  return (
    <span className="flex min-w-0 flex-col">
      <TruncatedText className="text-sm/5 font-medium text-label">{warning.title}</TruncatedText>
      {warning.detail ? (
        <TruncatedText lines={detailLines} className="text-xs/4.5 font-medium text-label-tertiary">
          {warning.detail}
        </TruncatedText>
      ) : null}
    </span>
  );
}
