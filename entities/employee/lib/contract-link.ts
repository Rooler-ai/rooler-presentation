/** The query param that opens one contract on HR → Contracts → Employee contracts. */
export const EMPLOYEE_CONTRACT_PARAM = "contract";

/**
 * Where an employee contract opens: the Contracts page's Employee tab with the
 * contract's dialog on top. An app path for `ScopedLink` / `useScopedRouter`,
 * which add the organization and the company selection.
 */
export const employeeContractHref = (contractUuid: string): string =>
  `/hr/contracts?tab=employees&${EMPLOYEE_CONTRACT_PARAM}=${encodeURIComponent(contractUuid)}`;
