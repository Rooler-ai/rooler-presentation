import type { ReactNode } from "react";
import { PresentationProviders } from "@/deck/presentation-providers";
import { PublicShell } from "@/shared/ui/public-page";

/** The app's public candidate layout, with the presentation's providers. */
export default function HiringPublicLayout({ children }: { children: ReactNode }) {
  return (
    <PresentationProviders>
      <PublicShell>{children}</PublicShell>
    </PresentationProviders>
  );
}
