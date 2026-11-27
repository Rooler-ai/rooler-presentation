"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { IconPlus } from "@/shared/ui/icons";
import { ScopedLink } from "@/shared/ui";

/**
 * The Claims board's CTA, past the toolbar's settings as on every board
 * (Figma 5820:100567: 36px, 16px padding, 6px between the plus and the
 * label): opens the create form; hidden without `claim:create`.
 */
export function NewClaimButton() {
  const canCreate = useCan(PERMISSIONS.CLAIM_CREATE);
  if (!canCreate) return null;
  return (
    <Button asChild className="h-9 cursor-pointer gap-1.5 rounded-[10px] px-4 shadow-none">
      <ScopedLink href="/safety/claims/new">
        <IconPlus className="size-4" aria-hidden />
        New claim
      </ScopedLink>
    </Button>
  );
}
