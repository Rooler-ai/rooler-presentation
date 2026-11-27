export interface LoadColumnActions {
  onOpenLoad: (loadId: string) => void;
  onOpenBroker: (brokerId: string) => void;
  /** Truck detail PAGE href (`?from=` back-link included) — trucks have a page, not a drawer. */
  truckPageHref: (truckId: string) => string;
  /** Trailers have no page yet — opens the `?trailer=` drawer. */
  onOpenTrailer: (trailerId: string) => void;
  onCopyText: (text: string, title: string) => void | Promise<void>;
}
