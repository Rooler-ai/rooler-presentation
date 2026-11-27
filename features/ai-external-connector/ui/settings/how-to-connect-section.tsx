"use client";

import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { IconChevronDown } from "@/shared/ui/icons";
import { SettingsSection } from "@/shared/ui/settings-page";

import { ExternalConnectorSteps } from "../connect-steps";

/**
 * Spec §3.1 H — the member card's connect steps (§4.2), folded by default. The
 * section's title is the trigger; the white body only renders while open.
 */
export function HowToConnectSection() {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <SettingsSection
        id="external-assistants-how-to-connect"
        title={
          <CollapsibleTrigger className="flex w-full items-center gap-1.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
            How to connect
            <IconChevronDown
              className={cn(
                "size-5 text-label-tertiary transition-transform",
                open && "rotate-180",
              )}
            />
          </CollapsibleTrigger>
        }
      >
        {open ? (
          <CollapsibleContent className="px-3 py-2.5">
            <ExternalConnectorSteps />
          </CollapsibleContent>
        ) : null}
      </SettingsSection>
    </Collapsible>
  );
}
