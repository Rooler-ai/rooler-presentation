"use client";

import { createContext, useContext } from "react";

export interface DepartmentContextValue {
  uuid: string;
  name: string;
}

const DepartmentContext = createContext<DepartmentContextValue | null>(null);

export const DepartmentProvider = DepartmentContext.Provider;

/**
 * The department whose page is open. Slot content the route injects into the
 * page (a widget composing another feature — the Teams card) reads the
 * department here: an element slot crosses the server→client boundary where a
 * render prop cannot, and a feature may not import the widget that fills it.
 */
export function useDepartmentContext(): DepartmentContextValue {
  const department = useContext(DepartmentContext);
  if (!department) {
    throw new Error("useDepartmentContext must be used inside the department detail page");
  }
  return department;
}
