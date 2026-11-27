import type {
  OrientationTopicCreate,
  OrientationTopicSetting,
  OrientationTopicUpdate,
} from "@/shared/api/generated/models";
import type { OrientationTopicEndorsement, OrientationTopicFormValues } from "@/shared/schemas";

import { readSettingsSaveFailure } from "./server-errors";

/** What each CDL endorsement means, for the topic chips and the dialog's checkboxes. */
export const ENDORSEMENT_LABELS: Record<OrientationTopicEndorsement, string> = {
  H: "Hazmat (H)",
  N: "Tank (N)",
  P: "Passenger (P)",
  S: "School bus (S)",
  T: "Doubles / triples (T)",
  X: "Tank + hazmat (X)",
};

/** Backend `TOPIC_KEY_RE`: lowercase letters, digits and underscores, up to 60. */
const KEY_MAX = 60;

/** Topics in their saved order (`sort_order`; missing ones keep the array order). */
export const sortTopics = (
  topics: readonly OrientationTopicSetting[] | null | undefined,
): OrientationTopicSetting[] =>
  [...(topics ?? [])]
    .map((topic, index) => ({ topic, index }))
    .sort(
      (a, b) =>
        (a.topic.sort_order ?? a.index + 1) - (b.topic.sort_order ?? b.index + 1) ||
        a.index - b.index,
    )
    .map(({ topic }) => topic);

/**
 * A new topic's key from its label ("Hours of service & ELD" → `hours_of_service_eld`),
 * unique among `existing` (`_2`, `_3`… within 60 characters).
 */
export const topicKeyFromLabel = (label: string, existing: Iterable<string>): string => {
  const taken = new Set(existing);
  const base =
    label
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, KEY_MAX)
      .replace(/_+$/g, "") || "topic";
  if (!taken.has(base)) return base;
  for (let n = 2; ; n += 1) {
    const suffix = `_${n}`;
    const candidate = `${base.slice(0, KEY_MAX - suffix.length).replace(/_+$/g, "")}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
};

export const emptyTopicForm = (): OrientationTopicFormValues => ({
  label: "",
  required: true,
  requires_endorsement: [],
});

const asEndorsements = (values: readonly string[] | undefined): OrientationTopicEndorsement[] =>
  (values ?? [])
    .map((value) => value.toUpperCase())
    .filter((value): value is OrientationTopicEndorsement => value in ENDORSEMENT_LABELS);

export const topicToForm = (topic: OrientationTopicSetting): OrientationTopicFormValues => ({
  label: topic.label,
  required: topic.required ?? true,
  requires_endorsement: asEndorsements(topic.requires_endorsement),
});

export const topicFormToCreate = (
  values: OrientationTopicFormValues,
  existingKeys: Iterable<string>,
): OrientationTopicCreate => ({
  key: topicKeyFromLabel(values.label, existingKeys),
  label: values.label.trim(),
  required: values.required,
  requires_endorsement: [...values.requires_endorsement],
});

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

/** PATCH body with only what changed (`{}` = nothing to save). */
export const topicFormToUpdate = (
  values: OrientationTopicFormValues,
  topic: OrientationTopicSetting,
): OrientationTopicUpdate => {
  const before = topicToForm(topic);
  const body: OrientationTopicUpdate = {};
  const label = values.label.trim();
  if (label !== before.label) body.label = label;
  if (values.required !== before.required) body.required = values.required;
  if (!sameSet(values.requires_endorsement, before.requires_endorsement)) {
    body.requires_endorsement = [...values.requires_endorsement];
  }
  return body;
};

/** "Hazmat (H) · Tank (N)" — the topic row's line; `null` when it applies to every driver. */
export const endorsementLine = (values: readonly string[] | undefined): string | null => {
  const list = asEndorsements(values);
  return list.length > 0 ? list.map((value) => ENDORSEMENT_LABELS[value]).join(" · ") : null;
};

/**
 * The `base_version` the page form should hold after a topic change saved `saved`.
 * A topic change is its own settings version, outside the form; when it is the very
 * next version after the form's base (nobody else saved in between) the form moves
 * onto it, so the next Save doesn't meet a 409 for our own topic edit. Otherwise the
 * base stays, and a teammate's save is still caught by the 409 banner.
 */
export const adoptedBaseVersion = (
  baseVersion: number | null,
  saved: number | null | undefined,
): number | null => {
  if (saved == null) return baseVersion;
  return saved === (baseVersion ?? 0) + 1 ? saved : baseVersion;
};

/** A topic change's failure in words: the 422's messages ("Keep at least one orientation topic."), else `fallback`. */
export const topicFailureMessage = (error: unknown, fallback: string): string => {
  const failure = readSettingsSaveFailure(error);
  if (failure?.kind === "validation") {
    const messages = failure.errors.map((problem) => problem.message);
    return messages.length > 0 ? messages.join(" ") : failure.message;
  }
  if (failure?.kind === "conflict") return failure.message;
  return fallback;
};
