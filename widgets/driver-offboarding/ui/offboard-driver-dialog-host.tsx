"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useDriverDetailQuery } from "@/features/drivers";

import { OFFBOARD_PARAM } from "./offboard-param";
import { StartOffboardingDialog } from "./start-offboarding-dialog";

export interface OffboardDriverDialogHostProps {
  driverUuid: string;
}

/**
 * Mounted next to the driver detail view, outside the ⋮ menu, so closing the
 * menu doesn't unmount the dialog. Opens off `?offboard=1`, written by
 * `OffboardDriverMenuItem`.
 */
export function OffboardDriverDialogHost({ driverUuid }: OffboardDriverDialogHostProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { data: driver } = useDriverDetailQuery(driverUuid);
  const open = searchParams.get(OFFBOARD_PARAM) === "1";

  const close = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete(OFFBOARD_PARAM);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [router, pathname, searchParams]);

  // Mounted only while open: the dialog fetches the reason and template
  // catalogs on mount, and every driver page view would otherwise pay for two
  // requests nobody asked for.
  if (!open) return null;

  return (
    <StartOffboardingDialog
      open={open}
      driverUuid={driverUuid}
      driverName={driver?.full_name?.trim() ?? ""}
      onClose={close}
    />
  );
}
