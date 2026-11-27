/**
 * Type seam for the Fleet Issues repair-shop search (Google Places). Kept apart
 * from `model/types.ts` so the shop lane never has to touch the issue seam —
 * same adapter rule though: UI imports from here, never from `generated/`.
 */
export type {
  ShopPlaceRead,
  ShopSearchCreate,
  ShopSearchRead,
  ShopSelectRequest,
  ShopViewRequest,
} from "@/shared/api/generated/models";
