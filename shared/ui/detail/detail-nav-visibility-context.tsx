"use client";

import { createContext, useContext } from "react";

const DetailNavVisibilityContext = createContext<boolean>(true);

export const DetailNavVisibilityProvider = DetailNavVisibilityContext.Provider;

export function useDetailNavVisible(): boolean {
  return useContext(DetailNavVisibilityContext);
}
