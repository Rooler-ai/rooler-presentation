/**
 * The company a per-company settings write is for. The sections render only
 * under `RequireSingleCompany`, so `null` is a mounting bug — refuse the write
 * (the mutation's error toast shows the sentence) rather than send a request
 * the backend would answer with the "kept per company" 422.
 */
export const requireCompanyUuid = (companyUuid: string | null): string => {
  if (!companyUuid) throw new Error("Pick one company to change its settings.");
  return companyUuid;
};
