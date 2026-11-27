"use client";

import type { ReactNode } from "react";
import { useCan } from "./use-can";
import type { Permission } from "./permissions";

export interface CanProps {
  permission: Permission;
  /** Rendered when permission is granted. */
  children: ReactNode;
  /** Rendered when permission is missing. Defaults to `null` (hidden). */
  fallback?: ReactNode;
}

/**
 * Declarative permission gate for UI.
 */
export const Can = ({ permission, children, fallback = null }: CanProps) => {
  const allowed = useCan(permission);
  return <>{allowed ? children : fallback}</>;
};
