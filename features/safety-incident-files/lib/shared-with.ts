import type { MatterRead } from "@/shared/api/generated/models";

/**
 * "Shared with" on Add a record / Note as requested (handoff 44 §1): the whole
 * file, or one matter of `file.matters[]`. A select item can't carry `""`, so
 * the whole file has its own value — and sends nothing.
 */
export const SHARED_WITH_WHOLE_FILE = "whole_file";

export interface SharedWithOption {
  value: string;
  label: string;
}

type SharedWithMatter = Pick<MatterRead, "uuid" | "kind" | "number" | "title" | "kind_label">;

/** "The whole file" first, then one option per matter: "{number} · {title}". */
export const sharedWithOptions = (matters: readonly SharedWithMatter[]): SharedWithOption[] => [
  { value: SHARED_WITH_WHOLE_FILE, label: "The whole file" },
  ...matters.map((matter) => ({
    value: matter.uuid,
    label:
      [matter.number, matter.title].filter((part) => part?.trim()).join(" · ") || matter.kind_label,
  })),
];

/**
 * The body part for the chosen option: a claim → `claim_uuid`, a review
 * (dispute) → `dispute_uuid`, never both. The whole file — or a matter no
 * longer on the file — sends nothing.
 */
export const sharedWithBody = (
  value: string,
  matters: readonly SharedWithMatter[],
): { claim_uuid: string } | { dispute_uuid: string } | Record<string, never> => {
  if (value === SHARED_WITH_WHOLE_FILE) return {};
  const matter = matters.find((m) => m.uuid === value);
  if (!matter) return {};
  return matter.kind === "dispute" ? { dispute_uuid: matter.uuid } : { claim_uuid: matter.uuid };
};

/**
 * The backend's 422s about the matter ("That matter isn't in this file.",
 * "Share it with one matter: …") belong on the Shared with field.
 */
export const isSharedWithError = (message: string): boolean =>
  /that matter isn['’]t in this file|share it with one matter/i.test(message);
