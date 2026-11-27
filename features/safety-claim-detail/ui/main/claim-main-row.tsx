import type { ReactNode } from "react";

/**
 * A row of two panels that keeps to its content (FRONTEND-320 #12): side by
 * side once the column is 56rem wide, the two halves as tall as the taller;
 * stacked under it. Unlike `SafetyMainRow` it doesn't stretch to fill the
 * column, so a short panel doesn't leave a tall empty box.
 */
export function ClaimMainRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1 @4xl:flex-row">{children}</div>;
}
