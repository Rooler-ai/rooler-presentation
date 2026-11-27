export * from "./use-auth";
export * from "./use-organizations";
export * from "./session-api";
export * from "./use-me";
export * from "./user-settings";

// Convenience aliases for a smoother migration
import { useMe } from "./use-me";

/** @deprecated Use useMe() instead */
export const useUser = () => useMe().user;

/** @deprecated Use useMe() instead */
export const usePermissions = () => useMe().permissions;
