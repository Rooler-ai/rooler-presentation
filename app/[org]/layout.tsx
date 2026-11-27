import { PresentationProviders } from "@/deck/presentation-providers";
import { EmbedBridge } from "@/deck/embed-bridge";
import { Toaster } from "@/shared/ui/components/sonner";

/**
 * The app's pages render here as they do inside the tenant shell's content
 * area (same padding, full-height scroller) — slides embed them in iframes.
 */
export default function OrgLayout({ children }: { children: React.ReactNode }) {
  return (
    <PresentationProviders>
      <EmbedBridge />
      <main className="flex h-svh min-h-0 flex-col overflow-auto bg-surface px-4 py-4 md:px-6 lg:px-8 lg:py-6">
        {children}
      </main>
      <Toaster />
    </PresentationProviders>
  );
}
