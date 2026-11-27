import { customInstance } from "@/shared/api/custom-instance";

/**
 * Reads the list behind a setting's `options_path` (already resolved — see
 * `lib/setting-options`). The path is the schema's, not a generated function's:
 * which lists a provider has is the catalog's business, so the answer comes
 * back untyped and `parseSettingOptions` reads it.
 */
export const getSettingOptions = (path: string): Promise<unknown> =>
  customInstance<unknown>({ url: path, method: "GET" });
