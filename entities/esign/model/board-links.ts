/**
 * The Packages tab opened on one package: `/esign?package=<uuid>` — and, from a
 * multi-company list, `&package_company=<uuid>` so the one-package read goes
 * to that company (doc 12 §2.22: the boards span the selection; `GET
 * /esign/packages/{uuid}` stays one company). Not `?company=`: that is the
 * page's selection, and narrowing it to open a link would change the board.
 */
export const PACKAGE_PARAM = "package";
export const PACKAGE_COMPANY_PARAM = "package_company";

export const esignPackageHref = (packageUuid: string, companyUuid?: string | null): string => {
  const query = new URLSearchParams({ [PACKAGE_PARAM]: packageUuid });
  if (companyUuid) query.set(PACKAGE_COMPANY_PARAM, companyUuid);
  return `/esign?${query.toString()}`;
};
