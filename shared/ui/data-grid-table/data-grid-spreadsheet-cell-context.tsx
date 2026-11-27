"use client";

import * as React from "react";

const DataGridSpreadsheetCellContext = React.createContext(false);

/** Wraps a cell portaled into jspreadsheet (see `DataGridSpreadsheet`), so the
 * cell's own renderer can tell it's not in the native grid. */
export function DataGridSpreadsheetCellProvider({ children }: { children: React.ReactNode }) {
  return (
    <DataGridSpreadsheetCellContext.Provider value>
      {children}
    </DataGridSpreadsheetCellContext.Provider>
  );
}

/** True only for a cell rendered inside spreadsheet mode's jspreadsheet portal. */
export function useIsDataGridSpreadsheetCell(): boolean {
  return React.useContext(DataGridSpreadsheetCellContext);
}
