/**
 * Display names of the routing providers, keyed by the backend's stored id —
 * `RouteProviderRead.name` is documented as "here" | "google", and the same
 * string comes back on the saved route (`RouteSavedRead.provider`) and on a
 * preview. One place for the words: the map's attribution tile and the Load
 * info tab's "Mileage provider" cell read the same map. Kept apart from the
 * map section so a text cell does not pull Mapbox into its chunk.
 */
export const ROUTE_PROVIDER_LABELS = {
  here: "HERE",
  google: "Google Maps",
} satisfies Record<string, string>;

/** The provider's name for a text cell; an unknown id is shown as stored, null = never routed. */
export const routeProviderLabel = (provider: string | null | undefined): string | null => {
  const trimmed = provider?.trim() ?? "";
  if (!trimmed) return null;
  return (ROUTE_PROVIDER_LABELS as Record<string, string>)[trimmed.toLowerCase()] ?? trimmed;
};
