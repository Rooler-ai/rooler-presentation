import type { ReactNode } from "react";

/** The red inline form-error line (`role="alert"`) — the server's sentence as sent. */
export function SafetyInlineError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-[13px]/5 text-accent-red">
      {children}
    </p>
  );
}
