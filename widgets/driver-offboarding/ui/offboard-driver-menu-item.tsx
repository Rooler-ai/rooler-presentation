"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LogOut } from "lucide-react";

import { useDriverDetailQuery } from "@/features/drivers";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DropdownMenuItem } from "@/shared/ui/components/dropdown-menu";

import { OFFBOARD_PARAM } from "./offboard-param";

export interface OffboardDriverMenuItemProps {
  driverUuid: string;
}

/**
 * "Offboard driver" entry for the driver header's ⋮ menu.
 *
 * The dialog can't live in here: the menu unmounts its content on close, which
 * would take the dialog with it. So the item only flips `?offboard=1` on the
 * URL and `OffboardDriverDialogHost` — mounted outside the menu — reacts to it.
 * Same indirection the page already uses for the `?truck=` / `?load=` panels.
 */
export function OffboardDriverMenuItem({ driverUuid }: OffboardDriverMenuItemProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Same query key as the page's own driver fetch, so this reads from cache.
  const { data: driver } = useDriverDetailQuery(driverUuid);

  const open = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(OFFBOARD_PARAM, "1");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [router, pathname, searchParams]);

  // `has_active_contract` is exactly the case the backend answers with a 409,
  // so not rendering the item means we never reach it. Hidden rather than
  // disabled: a driver with no contract can do nothing here, and a greyed-out
  // row explaining its own greyness is noise next to the same treatment on
  // Terminate driver.
  const canOffboard = Boolean(driver?.has_active_contract);
  const canStartOffboarding = useCan(PERMISSIONS.OFFBOARDING_START);

  if (!canStartOffboarding || !canOffboard) return null;

  return (
    <DropdownMenuItem onSelect={open} className="text-destructive focus:text-destructive">
      <LogOut className="mr-2 h-4 w-4" />
      Offboard driver
    </DropdownMenuItem>
  );
}
