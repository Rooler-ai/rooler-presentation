"use client";

import { Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";

/** Bar-toolbar primary CTA shared by the driver-balance tables. */
export function NewBalanceButton({ onClick }: { onClick: () => void }) {
  const canCreate = useCan(PERMISSIONS.AP_PAYROLL_CREATE);
  if (!canCreate) return null;
  return (
    <Button className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none" onClick={onClick}>
      <Plus className="mr-1.5 size-4" />
      New balance
    </Button>
  );
}
