import type { EsignStarterResult } from "@/shared/api/generated/models";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const joinParts = (parts: string[]) =>
  parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;

/**
 * The toast after "Add Rooler's starters" (`POST /esign/templates/starter`),
 * from the counts of what was created and updated:
 * "Added 8 documents and 3 packages. Updated 1 document and rebuilt 1 package."
 */
export function starterResultToast(result: EsignStarterResult): string {
  const createdForms = result.created_forms?.length ?? 0;
  const createdPackages = result.created_packages?.length ?? 0;
  const updatedForms = result.updated_forms?.length ?? 0;
  const rebuiltPackages = result.rebuilt_packages?.length ?? 0;

  const added = [
    createdForms ? count(createdForms, "document", "documents") : null,
    createdPackages ? count(createdPackages, "package", "packages") : null,
  ].filter((part): part is string => part !== null);
  const changed = [
    updatedForms ? `updated ${count(updatedForms, "document", "documents")}` : null,
    rebuiltPackages ? `rebuilt ${count(rebuiltPackages, "package", "packages")}` : null,
  ].filter((part): part is string => part !== null);

  const sentences: string[] = [];
  if (added.length) sentences.push(`Added ${joinParts(added)}.`);
  if (changed.length) {
    const text = joinParts(changed);
    sentences.push(`${text.charAt(0).toUpperCase()}${text.slice(1)}.`);
  }
  return sentences.length ? sentences.join(" ") : "Rooler's starters are already set up.";
}
