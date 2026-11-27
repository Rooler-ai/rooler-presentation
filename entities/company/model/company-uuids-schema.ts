import { z } from "zod";

/** The backend sentence for an empty list (`422 'A team must cover at least one company (company_uuids)'`). */
export const COMPANY_UUIDS_REQUIRED_MESSAGE = "A team must cover at least one company";

/**
 * A payload's `company_uuids` (`TeamCreate`, the member access editor): every
 * accessible uuid the user picked, at least one. Pairs with `CompanyMultiSelect`.
 */
export const companyUuidsField = z.array(z.guid()).min(1, COMPANY_UUIDS_REQUIRED_MESSAGE);
