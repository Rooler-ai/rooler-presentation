/** A company as the access editor shows it — a member's grant or one of the editor's own. */
export interface AccessCompany {
  uuid: string;
  name: string;
}

const key = (uuid: string) => uuid.toLowerCase();

/**
 * A member's grants split by what the editor may change: `editable` — the
 * uuids among the editor's own companies (what the PUT replaces); `fixed` —
 * grants outside them, shown as locked chips and never sent (the server keeps
 * them; naming one would be a 403).
 */
export const splitMemberCompanies = (
  granted: readonly AccessCompany[],
  editorCompanies: readonly { uuid: string }[],
): { editable: string[]; fixed: AccessCompany[] } => {
  const own = new Set(editorCompanies.map((company) => key(company.uuid)));
  const editable: string[] = [];
  const fixed: AccessCompany[] = [];
  for (const company of granted) {
    if (own.has(key(company.uuid))) editable.push(company.uuid);
    else fixed.push(company);
  }
  return { editable, fixed };
};

/**
 * The grants a save would take away — `before` minus `after` — named, for the
 * confirm dialog. A company no list names reads as its uuid.
 */
export const removedCompanies = (
  before: readonly string[],
  after: readonly string[],
  named: readonly AccessCompany[],
): AccessCompany[] => {
  const kept = new Set(after.map(key));
  const names = new Map(named.map((company) => [key(company.uuid), company.name]));
  return before
    .filter((uuid) => !kept.has(key(uuid)))
    .map((uuid) => ({ uuid, name: names.get(key(uuid)) ?? uuid }));
};

/** "A", "A and B", "A, B and C" — the companies a confirm dialog names. */
export const joinCompanyNames = (companies: readonly AccessCompany[]): string => {
  const names = companies.map((company) => company.name);
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
};
