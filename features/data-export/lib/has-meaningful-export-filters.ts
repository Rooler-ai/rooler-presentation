export const hasMeaningfulExportFilters = (
  filters: Record<string, unknown> | null | undefined,
): boolean => {
  if (!filters) return false;

  return Object.values(filters).some((value) => {
    if (value === undefined || value === null || value === "") return false;
    if (Array.isArray(value) && value.length === 0) return false;
    return true;
  });
};
