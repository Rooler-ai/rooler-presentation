"use client";

import { Check, ChevronDown } from "lucide-react";
import { StatusBadge, TableStatusDot, showSuccessToast, showErrorToast } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { getApiErrorMessage } from "@/shared/lib";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useUpdateVendorMutation } from "../../hooks/use-vendor-mutations";

interface VendorStatusCellProps {
  vendorId: string;
  isActive: boolean;
}

/** Vendor status (boolean `is_active`) as an outline badge — same look as the
 *  driver employment / AP status badges. The badge is the dropdown trigger, so
 *  it stays inline-editable: green = Active, gray = Inactive. */
const VENDOR_STATUS = {
  active: {
    label: "Active",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dotColor: "#059669",
  },
  inactive: {
    label: "Inactive",
    className: "border-slate-200 bg-slate-50 text-slate-600",
    dotColor: "#64748b",
  },
} as const;

const OPTIONS = [
  { value: true, ...VENDOR_STATUS.active },
  { value: false, ...VENDOR_STATUS.inactive },
];

export function VendorStatusCell({ vendorId, isActive }: VendorStatusCellProps) {
  const { mutate } = useUpdateVendorMutation();
  const canUpdate = useCan(PERMISSIONS.VENDOR_UPDATE);
  const cfg = isActive ? VENDOR_STATUS.active : VENDOR_STATUS.inactive;

  const handleChange = (value: boolean) => {
    if (value === isActive) return;
    mutate(
      { uuid: vendorId, data: { is_active: value } },
      {
        onSuccess: () => showSuccessToast("Vendor status updated"),
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Failed to update vendor status")),
      },
    );
  };

  if (!canUpdate) return <StatusBadge label={cfg.label} color={cfg.dotColor} />;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex cursor-pointer items-center gap-1 text-muted-foreground outline-none"
        >
          <StatusBadge label={cfg.label} color={cfg.dotColor} />
          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {OPTIONS.map((opt) => (
          <DropdownMenuItem
            key={opt.label}
            className="cursor-pointer gap-2"
            onSelect={() => handleChange(opt.value)}
          >
            <Check
              className={cn(
                "h-3.5 w-3.5 shrink-0 text-muted-foreground",
                opt.value === isActive ? "opacity-100" : "opacity-0",
              )}
            />
            <TableStatusDot color={opt.dotColor} className="shrink-0" />
            <span className="flex-1">{opt.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
