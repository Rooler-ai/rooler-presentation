const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Guard for values about to become `/{uuid}` path segments. URL params,
 * storage and other stringly-typed sources can leak junk ("true", "",
 * "undefined") — fetching with it turns into a guaranteed 422.
 */
export const isUuid = (value: string | null | undefined): value is string =>
  Boolean(value && UUID_RE.test(value));
