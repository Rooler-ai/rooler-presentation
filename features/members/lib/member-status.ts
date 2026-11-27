/** The companies a member keeps after revoking one — the body of the PUT. */
export const companiesWithout = (
  companies: readonly { uuid: string }[] | undefined,
  revokedUuid: string,
): string[] =>
  (companies ?? [])
    .map((company) => company.uuid)
    .filter((uuid) => uuid.toLowerCase() !== revokedUuid.toLowerCase());
