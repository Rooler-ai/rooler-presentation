import { FeatureKey } from "@/shared/api/generated/models";

/**
 * The feature key a provider tile is gated by (ADR 0005): `integration-<key>`
 * — `datatruck` → `integration-datatruck`. Only providers with a registered
 * key are gated at all; the rest are governed by the backend's own provider
 * list. Returns `null` when the bundle knows no such key, so an older bundle
 * keeps showing a provider the backend added a switch for later.
 */
export const providerFeatureKey = (providerKey: string): FeatureKey | null => {
  const candidate = `integration-${providerKey}`;
  return (Object.values(FeatureKey) as string[]).includes(candidate)
    ? (candidate as FeatureKey)
    : null;
};
