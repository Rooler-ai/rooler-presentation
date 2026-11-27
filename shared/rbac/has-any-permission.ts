import type { Permission } from "./permissions";

/**
 * Any-of check shared by route guards and nav filtering.
 *
 * Permissive on purpose in two cases: no requirement (`[]` / `undefined`) and
 * auth/me not resolved yet (`granted === undefined`) — callers that hide or
 * redirect must not flash on the initial load. Once resolved, at least one
 * of `required` has to be granted.
 */
export const hasAnyPermission = (
  granted: readonly string[] | undefined,
  required: readonly Permission[] | undefined,
): boolean => {
  if (!required?.length) return true;
  if (!granted) return true;
  return required.some((permission) => granted.includes(permission));
};
