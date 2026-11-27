/**
 * API Types Barrel Export
 *
 * Central export point for all API-related TypeScript types.
 * Import from here instead of individual files for cleaner imports.
 */

// Authentication types
export type { MeOrgContextResponse, UserCompany, UserSummary, User } from "./auth.types";

// AI types
export type {
  ComposeMode,
  ComposeRequest,
  ComposeResponse,
  ComposeErrorResponse,
  ComposeOptions,
} from "./ai.types";

export { composeRequestSchema, composeResponseSchema } from "./ai.types";
