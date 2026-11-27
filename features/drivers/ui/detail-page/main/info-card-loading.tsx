import type { InfoGridItem } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

/**
 * A card's own labels with a bar for each value while its record loads — not a
 * "---" that flips. The bar sits in a 20px line box, the value's own height,
 * so the card keeps its loaded size.
 */
export const withLoadingValues = (items: InfoGridItem[], loading: boolean): InfoGridItem[] =>
  loading
    ? items.map((item) => ({
        ...item,
        value: (
          <span className="flex h-5 items-center" aria-hidden>
            <Skeleton className="h-3.5 w-24" />
          </span>
        ),
      }))
    : items;
