/**
 * Factoring provider catalog — read-only data for any signed-in org member
 * (`GET /factoring/providers` needs a token, no permission). Its one consumer is
 * the factoring settings slot, which maps rows to the factor form's provider
 * options; there is no catalog screen.
 * Import from `@features/factoring-providers` only; avoid deep imports.
 */
export { factoringProvidersApi, factoringProvidersKeys } from "./api";
export {
  useFactoringProvidersQuery,
  useFactoringProviderQuery,
  type FactoringProvidersQueryParams,
  type UseFactoringProviderQueryOptions,
} from "./hooks";
