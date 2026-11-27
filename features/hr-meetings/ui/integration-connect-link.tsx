"use client";

import { Plug } from "lucide-react";

import { tenantSettingsPath } from "@/shared/lib/tenant-settings-path";
import { useScopedRouter } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";

export interface IntegrationConnectLinkProps {
  className?: string;
}

/**
 * "Set up integration" affordance shown next to a not-connected provider option
 * (a Zoom type, a Google/Outlook calendar). Jumps to Settings → Integrations.
 *
 * Rendered inside a disabled `SelectItem` (whose `pointer-events` are off), so it
 * re-enables its own pointer events and stops the click from bubbling into the
 * item — the click navigates instead of (failing to) select.
 */
export function IntegrationConnectLink({ className }: IntegrationConnectLinkProps) {
  const router = useScopedRouter();

  return (
    <button
      type="button"
      aria-label="Set up integration"
      title="Set up integration"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        router.push(tenantSettingsPath("integrations"));
      }}
      className={cn(
        "pointer-events-auto inline-flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
        className,
      )}
    >
      <Plug className="size-3.5" aria-hidden />
    </button>
  );
}
