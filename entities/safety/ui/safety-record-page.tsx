import type { ReactNode } from "react";

/**
 * The root of a full-bleed Safety record page (claim, crash, crash file,
 * incident file, dispute, inspection, event): cancels the tenant shell's
 * padding so the page runs edge to edge under its own header. The Safety
 * layout hands every sub-route over bare (no section title, no tabs), but only
 * these pages wrap themselves — `/claims/new`, `/inspection/new` and the
 * matches queue keep the shell's padding.
 */
export function SafetyRecordPage({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      {children}
    </div>
  );
}
