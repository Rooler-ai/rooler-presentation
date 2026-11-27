/** Legal suffixes carry no identity — "Echo Global Logistics Inc" is "EG", not "EI". */
const LEGAL_SUFFIXES = new Set([
  "inc",
  "llc",
  "ltd",
  "co",
  "corp",
  "company",
  "incorporated",
  "limited",
  "lp",
  "llp",
  "plc",
  "gmbh",
]);

/**
 * Up to two initials standing in for a partner's logo, which the API does not
 * carry (BAC-377). Falls back to the first two characters when the name is one
 * unsplittable token, and to an em dash when there is no name at all.
 */
export function partnerInitials(name: string | null | undefined): string {
  const words = (name ?? "")
    .split(/[\s.,/&-]+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((word) => word !== "" && !LEGAL_SUFFIXES.has(word.toLowerCase()));

  if (words.length === 0) {
    const bare = (name ?? "").replace(/[^\p{L}\p{N}]/gu, "");
    return bare === "" ? "—" : bare.slice(0, 2).toUpperCase();
  }
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}
