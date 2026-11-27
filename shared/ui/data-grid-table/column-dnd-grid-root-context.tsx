"use client";

import * as React from "react";

export const DataGridColumnDnDGridRootContext =
  React.createContext<React.RefObject<HTMLDivElement | null> | null>(null);

export type DataGridColumnDnDGridRootProviderProps = {
  gridRootRef: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
};

export const DataGridColumnDnDGridRootProvider = ({
  gridRootRef,
  children,
}: DataGridColumnDnDGridRootProviderProps) => (
  <DataGridColumnDnDGridRootContext.Provider value={gridRootRef}>
    {children}
  </DataGridColumnDnDGridRootContext.Provider>
);

export const useDataGridColumnDnDGridRootRef = () =>
  React.useContext(DataGridColumnDnDGridRootContext);
