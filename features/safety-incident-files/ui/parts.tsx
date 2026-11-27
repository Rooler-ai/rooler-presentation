import type { ReactNode } from "react";

import { SAFETY_TONE_CLASSES } from "@/entities/safety";
import type { SafetyTone } from "@/entities/safety";
import { cn } from "@/shared/lib/cn";
import { OutlineStatusBadge } from "@/shared/ui";

/** Sidebar / form sub-heading and the 8px dot — the kit's. */
export {
  SafetyInlineError as FormError,
  SafetySectionLabel as SectionLabel,
  SafetyToneDot as ToneDot,
} from "@/entities/safety";

/**
 * A panel of the file page — the Safety record pages' white panel
 * (`SafetyMainPanel`'s frame: no border, 12px padding, on the secondary
 * background), 13px body text.
 */
export function FileCard({
  children,
  className,
  ...rest
}: { children: ReactNode; className?: string } & React.ComponentProps<"section">) {
  return (
    <section
      {...rest}
      className={cn(
        "flex min-w-0 flex-col gap-3 bg-surface p-3 text-[13px]/5 text-label",
        className,
      )}
    >
      {children}
    </section>
  );
}

/** A panel's title (18px / 600, as every Safety record panel) with the 13px secondary note beside it. */
export function FileCardHeader({
  title,
  note,
  action,
  id,
}: {
  title: ReactNode;
  note?: ReactNode;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={id} className="text-lg/6 font-semibold text-label">
          {title}
        </h2>
        {note ? <p className="text-[13px]/5 text-label-secondary">{note}</p> : null}
      </div>
      {action}
    </div>
  );
}

/**
 * The matter's outline chip (Figma 6184:100187, 6184:100828): white, a hairline
 * border, 12px text in the direction's colour — "Against you" red, "Your
 * equipment" blue.
 */
export function MatterChip({ label, tone = "muted" }: { label: string; tone?: SafetyTone }) {
  return <OutlineStatusBadge label={label} className={SAFETY_TONE_CLASSES[tone].text} />;
}

/** Inset text input / select / textarea classes (min-h 40, radius 8). */
export const insetInputClass =
  "min-h-10 w-full rounded-lg border border-line bg-surface-secondary px-3 text-sm text-label placeholder:text-label-quaternary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
