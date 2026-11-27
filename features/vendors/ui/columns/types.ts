export interface VendorColumnActions {
  /**
   * The vendor's detail page. A real href rather than a click handler: the name
   * itself is the link, so the row opens in a new tab like every other table
   * here (see `TruckNumberCell`).
   */
  vendorHref: (vendorId: string) => string;
}
