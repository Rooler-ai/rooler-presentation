import type { InfiniteData } from "@tanstack/react-query";
import type {
  ClaimRead as SafetyClaim,
  ClaimUpdate as SafetyClaimPayload,
  PageClaimRead as SafetyClaimsListResponse,
} from "@/shared/api/generated/models";

const isInfiniteClaimsData = (prev: unknown): prev is InfiniteData<SafetyClaimsListResponse> =>
  typeof prev === "object" &&
  prev !== null &&
  "pages" in prev &&
  Array.isArray((prev as InfiniteData<SafetyClaimsListResponse>).pages) &&
  "pageParams" in prev;

const patchClaim = (claim: SafetyClaim, uuid: string, patch: Partial<SafetyClaimPayload>) =>
  claim.uuid === uuid ? ({ ...claim, ...patch } as SafetyClaim) : claim;

const patchOneListPage = (
  page: SafetyClaimsListResponse | undefined,
  uuid: string,
  patch: Partial<SafetyClaimPayload>,
): SafetyClaimsListResponse | undefined => {
  if (!page) {
    return page;
  }
  return {
    ...page,
    items: (page.items ?? []).map((claim) => patchClaim(claim, uuid, patch)),
  };
};

const isListPage = (prev: unknown): prev is SafetyClaimsListResponse =>
  typeof prev === "object" &&
  prev !== null &&
  Array.isArray((prev as SafetyClaimsListResponse).items);

/**
 * Patches one claim in a cache entry under `claimsKeys.lists`. Three shapes
 * live there: an infinite query, one page (`{ items }`) and — the driver's and
 * the vehicle's Claims tabs, which drain every page — a flat `ClaimRead[]`.
 * An entry of any other shape is returned untouched: guessing turned the flat
 * array into an object and crashed the tab on its next `.filter`.
 */
export const patchClaimInListCacheEntry = (
  prev: unknown,
  uuid: string,
  patch: Partial<SafetyClaimPayload>,
): unknown => {
  if (prev == null) {
    return prev;
  }
  if (isInfiniteClaimsData(prev)) {
    return {
      ...prev,
      pages: prev.pages.map((p) => patchOneListPage(p, uuid, patch) ?? p),
    };
  }
  if (Array.isArray(prev)) {
    return (prev as SafetyClaim[]).map((claim) => patchClaim(claim, uuid, patch));
  }
  return isListPage(prev) ? patchOneListPage(prev, uuid, patch) : prev;
};
