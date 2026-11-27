export { FuelCardVisual, type FuelCardVisualProps } from "./fuel-card-visual";
export { ChartLegendPills } from "./chart-legend-pills";
export { FuelUsageCard, type FuelUsageCardProps } from "./fuel-usage-card";
// The `.lazy` wrappers are the public entry points — importing the eager chart
// modules would drag Recharts into every bundle that touches the slice.
export { FuelTrendChart } from "./fuel-trend-chart.lazy";
export type { FuelTrendChartProps, FuelTrendPoint, FuelTrendSeries } from "./fuel-trend-chart";
