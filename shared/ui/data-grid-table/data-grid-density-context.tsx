"use client";

import * as React from "react";

import { DEFAULT_TABLE_DENSITY, type TableDensity } from "@/shared/lib/data-grid-density";

const DataGridDensityContext = React.createContext<TableDensity | null>(null);

export function DataGridDensityProvider({
  density,
  children,
}: {
  density: TableDensity;
  children: React.ReactNode;
}) {
  return (
    <DataGridDensityContext.Provider value={density}>{children}</DataGridDensityContext.Provider>
  );
}

/** Density for the active `DataGridTable`; falls back to default when used outside a grid. */
export function useDataGridDensity(): TableDensity {
  return React.useContext(DataGridDensityContext) ?? DEFAULT_TABLE_DENSITY;
}
