import type { ReactNode } from "react";

export function SectionHeading({ children }: { children: ReactNode }) {
  return <h2 className="text-lg leading-6 font-semibold text-label">{children}</h2>;
}
