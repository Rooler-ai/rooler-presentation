import { useUrlParam } from "@/shared/hooks";

/** The query param of the open item's dialog: `?item=<uuid>`. */
export const COMPLIANCE_ITEM_PARAM = "item";

/**
 * The item open in `ComplianceItemDialog` — `[uuid | null, open(uuid | null)]`.
 * Opening pushes a history entry, so Back closes the dialog; a link (a
 * dispatch block message) can carry it.
 */
export const useComplianceItemParam = () => useUrlParam(COMPLIANCE_ITEM_PARAM);
