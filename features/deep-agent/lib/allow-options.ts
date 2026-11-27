import type { DeepAllowOptions, DeepAllowScope } from "../model/types";

const SCOPES = new Set<string>(["always", "session"]);

/**
 * `allow_options` as sent (`{tool: unknown[]}`, the schema leaves the items untyped)
 * → only the scopes this client knows; a tool left with none is dropped, so a lookup
 * that misses means "offer neither".
 */
export function toAllowOptions(
  raw: Record<string, unknown[]> | null | undefined,
): DeepAllowOptions {
  const options: DeepAllowOptions = {};
  for (const [tool, scopes] of Object.entries(raw ?? {})) {
    if (!Array.isArray(scopes)) continue;
    const known = scopes.filter(
      (scope): scope is DeepAllowScope => typeof scope === "string" && SCOPES.has(scope),
    );
    if (known.length > 0) options[tool] = known;
  }
  return options;
}
