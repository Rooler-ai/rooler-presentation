/**
 * Owner contracts — a vendor owning a truck/trailer and their share of its
 * gross (`/settings/hr/owner-contracts`). The Contracts page's second tab, and
 * the vendor detail page's HR tab (history table + Contract rail).
 */
export { OwnerContractsTable } from "./ui/owner-contracts-table";
export { VendorOwnerContractsSection } from "./ui/vendor-owner-contracts-section";
export { VendorOwnerContractCard } from "./ui/vendor-owner-contract-card";
export { useVendorOwnerContractsQuery } from "./hooks/use-vendor-owner-contracts-query";
