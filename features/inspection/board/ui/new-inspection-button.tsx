"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconPlus } from "@/shared/ui/icons";

/**
 * The Inspections page's header CTA, as the Claims board's "New claim": opens
 * the Add inspection page (`/safety/inspection/new` — Auto Create reads an
 * uploaded report, Manual Create is the full form); hidden without
 * `inspection:create`.
 */
export function NewInspectionButton() {
  const canCreate = useCan(PERMISSIONS.INSPECTION_CREATE);
  if (!canCreate) return null;
  return (
    <Button asChild className="h-9 cursor-pointer gap-1.5 rounded-[10px] px-4 shadow-none">
      <ScopedLink href="/safety/inspection/new">
        <IconPlus className="size-4" aria-hidden />
        New inspection
      </ScopedLink>
    </Button>
  );
}
