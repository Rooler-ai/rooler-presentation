import type { MeOrgContextResponse } from "@/shared/api/types";

/**
 * A refetched context over the cached one. `plan` and `user_features` are
 * optional on the wire and a realtime patch may have filled them since, so an
 * OMITTED field keeps the previous value — but `plan: null` is the backend's
 * word that the organization has no plan (a cancelled tier) and must land,
 * which `??` would turn into "omitted". Everything else is the fresh payload.
 */
export const mergeAuthMe = (
  fresh: MeOrgContextResponse,
  prev: MeOrgContextResponse | undefined,
): MeOrgContextResponse => ({
  ...fresh,
  plan: fresh.plan === undefined ? prev?.plan : fresh.plan,
  user_features: fresh.user_features ?? prev?.user_features,
});
