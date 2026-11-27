/** Short, locale-aware date — `Jun 17, 2026`. Returns "—" when missing. */
export const formatGeneralIssueDate = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

/** Task progress rollup — `3 / 8`. */
export const formatTaskProgress = (done: number, total: number): string => `${done} / ${total}`;
