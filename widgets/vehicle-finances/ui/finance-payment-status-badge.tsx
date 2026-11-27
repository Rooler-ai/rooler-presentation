import { VehicleFinancePaymentStatus } from "@/shared/api/generated/models";
import { StatusBadge } from "@/shared/ui";

const CONFIG: Record<VehicleFinancePaymentStatus, { label: string; color: string }> = {
  [VehicleFinancePaymentStatus.pending]: { label: "Pending", color: "#64748b" },
  [VehicleFinancePaymentStatus.paid]: { label: "Paid", color: "#059669" },
  [VehicleFinancePaymentStatus.skipped]: { label: "Skipped", color: "#d97706" },
  [VehicleFinancePaymentStatus.cancelled]: { label: "Cancelled", color: "#dc2626" },
};

export function FinancePaymentStatusBadge({
  status,
  overdue,
}: {
  status: VehicleFinancePaymentStatus;
  /** Overrides the label/color with the overdue state — `pending` only. */
  overdue?: boolean;
}) {
  if (overdue) return <StatusBadge label="Overdue" color="#dc2626" />;
  const config = CONFIG[status];
  return <StatusBadge label={config.label} color={config.color} />;
}
