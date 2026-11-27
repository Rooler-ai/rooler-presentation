import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

export type SettingRowProps = {
  label: ReactNode;
  description?: ReactNode;
  /** Beside the label — e.g. a "Federal rule" chip or a lock icon. */
  badge?: ReactNode;
  /** Right-aligned control: a `Switch`, a `SettingsNumberInput`, a segmented pick. */
  control?: ReactNode;
  /** Full-width content under the label row (notes box, nested rows, a callout). */
  children?: ReactNode;
  /** Field-level message under the row (red). */
  error?: ReactNode;
  /** Non-blocking message under the row (orange) — hidden while there is an `error`. */
  warning?: ReactNode;
  /** Connects the label to the control (`<label htmlFor>`). */
  htmlFor?: string;
  className?: string;
};

/**
 * One setting inside a `SettingsSection` (Figma 5764:91726 rows): 14px medium label
 * over a secondary description on the left, the control on the right, optional
 * full-width children below.
 */
export const SettingRow = ({
  label,
  description,
  badge,
  control,
  children,
  error,
  warning,
  htmlFor,
  className,
}: SettingRowProps) => {
  const LabelTag = htmlFor ? "label" : "div";
  return (
    <div className={cn("flex flex-col gap-2.5 px-3 py-2.5", className)}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <LabelTag
              {...(htmlFor ? { htmlFor } : {})}
              className="text-sm leading-5 font-medium text-label"
            >
              {label}
            </LabelTag>
            {badge}
          </div>
          {description ? (
            <p className="text-xs leading-[18px] text-label-secondary">{description}</p>
          ) : null}
        </div>
        {control ? <div className="flex shrink-0 items-center gap-2">{control}</div> : null}
      </div>
      {error ? (
        <p className="text-xs leading-[18px] text-accent-red">{error}</p>
      ) : warning ? (
        <p className="text-xs leading-[18px] text-accent-orange">{warning}</p>
      ) : null}
      {children}
    </div>
  );
};
