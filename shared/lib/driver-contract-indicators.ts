import { cn } from "./cn";

/** Contract-type pill on driver cells (live-board + boards). `label` feeds the
 *  hover tooltip, `text` is the compact pill glyph. */
export const DRIVER_CONTRACT_INDICATORS: Record<
  string,
  { text: string; label: string; className: string }
> = {
  company_cpm: {
    text: "C",
    label: "Company CPM",
    className: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  },
  company_percentage: {
    text: "C%",
    label: "Company Percentage",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  lease_operator: {
    text: "L/O",
    label: "Lease Operator",
    className: "border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-400",
  },
  lease_owner: {
    text: "L",
    label: "Lease Owner",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  owner_operator: {
    text: "O",
    label: "Owner Operator",
    className: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400",
  },
};

export const getDriverContractIndicatorClasses = (
  contractType: string | null | undefined,
): string | null => {
  if (!contractType) return null;
  const entry = DRIVER_CONTRACT_INDICATORS[contractType];
  if (!entry) return null;
  return cn(
    "inline-flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded border px-1 text-[10px] font-semibold",
    entry.className,
  );
};

export const getDriverContractIndicatorText = (
  contractType: string | null | undefined,
): string | null => {
  if (!contractType) return null;
  return DRIVER_CONTRACT_INDICATORS[contractType]?.text ?? null;
};

/** Full contract-type name for tooltips (falls back to humanized key). */
export const getDriverContractIndicatorLabel = (
  contractType: string | null | undefined,
): string | null => {
  if (!contractType) return null;
  return (
    DRIVER_CONTRACT_INDICATORS[contractType]?.label ??
    contractType.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
};
