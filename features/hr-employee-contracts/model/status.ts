import { EmployeeContractStatus } from "@/shared/api/generated/models";

export const EMPLOYEE_CONTRACT_STATUS_LABELS: Record<EmployeeContractStatus, string> = {
  [EmployeeContractStatus.pending]: "Pending",
  [EmployeeContractStatus.active]: "Active",
  [EmployeeContractStatus.ended]: "Ended",
  [EmployeeContractStatus.expired]: "Expired",
  [EmployeeContractStatus.cancelled]: "Cancelled",
};

/** The palette of the Driver and Owner contracts tabs beside this one. */
export const EMPLOYEE_CONTRACT_STATUS_ACCENTS: Record<EmployeeContractStatus, string> = {
  [EmployeeContractStatus.pending]: "border-blue-200 bg-blue-50 text-blue-700",
  [EmployeeContractStatus.active]: "border-emerald-200 bg-emerald-50 text-emerald-700",
  [EmployeeContractStatus.ended]: "border-red-200 bg-red-50 text-red-800",
  [EmployeeContractStatus.expired]: "border-zinc-200 bg-zinc-50 text-zinc-600",
  [EmployeeContractStatus.cancelled]: "border-zinc-200 bg-zinc-50 text-zinc-600",
};

const FALLBACK_ACCENT = "border-zinc-200 bg-zinc-50 text-zinc-600";

/** Label and accent of a status, safe for one the client does not know yet. */
export const employeeContractStatusPresentation = (
  status: string,
): { label: string; accent: string } => {
  const known = status as EmployeeContractStatus;
  const label = EMPLOYEE_CONTRACT_STATUS_LABELS[known];
  if (label) return { label, accent: EMPLOYEE_CONTRACT_STATUS_ACCENTS[known] };
  return {
    label: status ? status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ") : "—",
    accent: FALLBACK_ACCENT,
  };
};

/**
 * What a contract's status allows (the backend's rules, mirrored so the UI
 * never offers a control that answers 409):
 *  - pending: everything is editable; it can be activated or withdrawn;
 *  - active: only the end date, the number and the notes; pay is locked
 *    (`pay_locked`) — a pay change is a NEW contract; it can be ended;
 *  - ended / expired / cancelled: read-only (`closed`).
 */
export const contractAllows = (status: string) => {
  const pending = status === EmployeeContractStatus.pending;
  const active = status === EmployeeContractStatus.active;
  return {
    edit: pending || active,
    editPay: pending,
    activate: pending,
    end: pending || active,
    changePay: active,
  };
};
