export const TABLE_DENSITY_LEVELS = [
  "compact",
  "default",
  "comfortable",
] as const;

export type TableDensity = (typeof TABLE_DENSITY_LEVELS)[number];

export const DEFAULT_TABLE_DENSITY: TableDensity = "default";

export const getNextTableDensity = (
  current: TableDensity,
  direction: "decrease" | "increase"
): TableDensity => {
  const index = TABLE_DENSITY_LEVELS.indexOf(current);
  if (index === -1) return DEFAULT_TABLE_DENSITY;

  const nextIndex =
    direction === "decrease"
      ? Math.max(0, index - 1)
      : Math.min(TABLE_DENSITY_LEVELS.length - 1, index + 1);

  return TABLE_DENSITY_LEVELS[nextIndex]!;
};

export const getTableDensityLabel = (density: TableDensity): string => {
  if (density === "compact") return "Compact";
  if (density === "comfortable") return "Comfortable";
  return "Default";
};

export const getEstimatedRowHeightByDensity = (
  density: TableDensity,
  baseHeight: number
): number => {
  if (density === "compact") return Math.max(34, Math.round(baseHeight * 0.82));
  if (density === "comfortable") return Math.max(40, Math.round(baseHeight * 1.15));
  return baseHeight;
};
