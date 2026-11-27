import type {
  LessonCreate,
  LessonRead,
  LessonUpdate,
  LessonVariantRead,
  LessonVariantReadSop,
  LessonVariantWrite,
  Quiz,
} from "@/shared/api/generated/models";
import type {
  TrainingLessonCreateFormValues,
  TrainingLessonFormValues,
  TrainingLessonSopFormValues,
  TrainingLessonVariantFormValues,
  TrainingQuizQuestionFormValues,
} from "@/shared/schemas";
import { capitalize } from "@/shared/lib/format";

/** Languages the "Add a language" menu offers first (any `xx` / `xx-YY` code works). */
export const COMMON_LESSON_LANGUAGES = [
  "en",
  "es",
  "ru",
  "uk",
  "uz",
  "pl",
  "ro",
  "pt",
  "fr",
  "tr",
  "ky",
  "kk",
  "hi",
  "pa",
  "ar",
] as const;

let displayNames: Intl.DisplayNames | null | undefined;

/** "en" → "English", "pt-BR" → "Brazilian Portuguese"; the code itself when the runtime can't name it. */
export const languageLabel = (code: string): string => {
  if (displayNames === undefined) {
    try {
      displayNames = new Intl.DisplayNames(["en"], { type: "language" });
    } catch {
      displayNames = null;
    }
  }
  try {
    return displayNames?.of(code) ?? code;
  } catch {
    return code;
  }
};

/** A new language version: no files, no links, no quiz, no SOP. */
export const emptyVariant = (language: string): TrainingLessonVariantFormValues => ({
  language,
  files: [],
  links: [],
  quiz: { kind: "none", externalUrl: "", questions: [] },
  sop: null,
});

const stringOf = (value: unknown): string | null =>
  typeof value === "string" && value ? value : null;

/**
 * `variants[].sop` (`{sop_uuid, title, version, version_uuid}`, typed loosely
 * by the client) → the form's SOP material; `null` when there is none or it
 * carries no version uuid to send back.
 */
export function lessonSopToForm(
  raw: LessonVariantReadSop | undefined,
): TrainingLessonSopFormValues | null {
  if (!raw || typeof raw !== "object") return null;
  const versionUuid = stringOf(raw.version_uuid);
  if (!versionUuid) return null;
  return {
    sopUuid: stringOf(raw.sop_uuid) ?? "",
    title: stringOf(raw.title) ?? "SOP",
    version: typeof raw.version === "number" ? raw.version : null,
    versionUuid,
  };
}

/** "Pre-trip inspection v3" — an SOP version as a lesson's material. */
export const lessonSopLabel = (sop: Pick<TrainingLessonSopFormValues, "title" | "version">) =>
  sop.version != null ? `${sop.title} v${sop.version}` : sop.title;

/** A new quiz question: two empty answers, none marked right yet, no id (the backend makes one). */
export const emptyQuestion = (): TrainingQuizQuestionFormValues => ({
  id: null,
  text: "",
  choices: ["", ""],
  answer: null,
});

const quizToForm = (quiz: Quiz | undefined): TrainingLessonVariantFormValues["quiz"] => ({
  kind: quiz?.kind ?? "none",
  externalUrl: quiz?.external_url ?? "",
  questions: (quiz?.questions ?? []).map((q) => ({
    id: q.id ?? null,
    text: q.text,
    choices: [...q.choices],
    answer: q.answer,
  })),
});

const variantToForm = (variant: LessonVariantRead): TrainingLessonVariantFormValues => ({
  language: variant.language,
  files: (variant.files ?? []).map((f) => ({
    uuid: f.uuid,
    name: f.name,
    contentType: f.content_type ?? null,
    size: f.size ?? null,
    downloadUrl: f.download_url ?? null,
  })),
  links: (variant.links ?? []).map((l) => ({ label: l.label ?? "", url: l.url })),
  quiz: quizToForm(variant.quiz),
  sop: lessonSopToForm(variant.sop),
});

/** A read → the editor's values (every language version, question ids kept). */
export const lessonToFormValues = (lesson: LessonRead): TrainingLessonFormValues => ({
  title: lesson.title,
  description: lesson.description ?? "",
  topicKeys: [...(lesson.topic_keys ?? [])],
  passMark: lesson.pass_mark,
  minutes: lesson.minutes ?? null,
  active: lesson.active,
  variants: (lesson.variants ?? []).map(variantToForm),
});

const quizToWrite = (quiz: TrainingLessonVariantFormValues["quiz"]): Quiz => {
  if (quiz.kind === "questions") {
    return {
      kind: "questions",
      questions: quiz.questions.map((q) => ({
        // Kept so the driver app's answers keep pointing at the same question; a new one has none.
        ...(q.id ? { id: q.id } : {}),
        text: q.text.trim(),
        choices: q.choices.map((c) => c.trim()),
        answer: q.answer ?? 0,
      })),
    };
  }
  if (quiz.kind === "external") return { kind: "external", external_url: quiz.externalUrl.trim() };
  return { kind: "none" };
};

/**
 * One language version → `LessonVariantWrite` (files by uuid, in order). The
 * SOP version goes back whenever the version has one — the PATCH replaces
 * every version, and one sent without `sop_version_uuid` loses its SOP — and
 * is left out when it has none (which is how one is removed).
 */
export const variantToWrite = (variant: TrainingLessonVariantFormValues): LessonVariantWrite => ({
  language: variant.language.trim(),
  file_uuids: variant.files.map((f) => f.uuid),
  links: variant.links.map((l) => ({ label: l.label.trim() || null, url: l.url.trim() })),
  quiz: quizToWrite(variant.quiz),
  ...(variant.sop?.versionUuid ? { sop_version_uuid: variant.sop.versionUuid } : {}),
});

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * The PATCH body: only what differs from the read. `variants` is sent whole
 * whenever any version changed (the backend replaces them all). `{}` =
 * nothing to save.
 */
export const formValuesToLessonUpdate = (
  values: TrainingLessonFormValues,
  lesson: LessonRead,
): LessonUpdate => {
  const loaded = lessonToFormValues(lesson);
  const body: LessonUpdate = {};
  const title = values.title.trim();
  if (title !== loaded.title) body.title = title;
  const description = values.description.trim();
  if (description !== loaded.description.trim()) body.description = description || null;
  const topics = values.topicKeys.map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (!sameList(topics, loaded.topicKeys)) body.topic_keys = topics;
  if (values.passMark !== loaded.passMark) body.pass_mark = values.passMark;
  if (values.minutes !== loaded.minutes) body.minutes = values.minutes;
  if (values.active !== loaded.active) body.active = values.active;
  const variants = values.variants.map(variantToWrite);
  if (JSON.stringify(variants) !== JSON.stringify(loaded.variants.map(variantToWrite))) {
    body.variants = variants;
  }
  return body;
};

/** "Add lesson" → `LessonCreate` (material is added in the editor once the lesson exists). */
export const createFormToBody = (values: TrainingLessonCreateFormValues): LessonCreate => ({
  title: values.title.trim(),
  pass_mark: values.passMark,
  minutes: values.minutes,
});

/** "1 of 3 on" / "2 rules" / "None" for the catalog's Rules column. */
export const lessonRulesLabel = (lesson: Pick<LessonRead, "rules" | "active_rules">): string => {
  const total = lesson.rules ?? 0;
  const on = lesson.active_rules ?? 0;
  if (total === 0) return "None";
  return `${on} of ${total} on`;
};

/** Topic keys that are initialisms: shown in capitals, not as "Cdl". */
const TOPIC_INITIALISMS = new Set([
  "cdl",
  "hos",
  "eld",
  "mvr",
  "psp",
  "dot",
  "fmcsa",
  "sms",
  "csa",
  "pti",
  "dvir",
]);

/** "speeding" / "drug_alcohol" / "cdl" → "Speeding" / "Drug alcohol" / "CDL" for a topic chip. */
export const topicLabel = (key: string): string => {
  const words = key.replace(/[_-]+/g, " ").trim();
  if (!words) return key;
  return words
    .split(" ")
    .map((word, index) => {
      if (TOPIC_INITIALISMS.has(word.toLowerCase())) return word.toUpperCase();
      return index === 0 ? capitalize(word) : word;
    })
    .join(" ");
};

export type LessonReadiness = "off" | "needs_material" | "ready" | "assigning";

/**
 * One word for where a lesson stands, in place of three columns that each
 * said part of it: turned off → nothing happens; no material → no rule can
 * be switched on; material but every rule off → ready; a rule on → drivers
 * are being assigned it.
 */
export const lessonReadiness = (
  lesson: Pick<LessonRead, "active" | "has_material" | "active_rules">,
): LessonReadiness => {
  if (!lesson.active) return "off";
  if (!lesson.has_material) return "needs_material";
  return (lesson.active_rules ?? 0) > 0 ? "assigning" : "ready";
};

export const LESSON_READINESS_LABELS: Record<LessonReadiness, string> = {
  off: "Turned off",
  needs_material: "Needs material",
  ready: "Ready",
  assigning: "Assigning",
};

/** What a lesson still needs before drivers get it, as the editor's one-line hint. */
export const lessonReadinessHint = (readiness: LessonReadiness): string => {
  switch (readiness) {
    case "off":
      return "Turned off: no rule assigns it. Switch it on under Lesson settings.";
    case "needs_material":
      return "Add a file, a link or a quiz in at least one language. Then a rule can assign it.";
    case "ready":
      return "Has material. Switch on a rule under Training › Rules and drivers start getting it.";
    case "assigning":
      return "Assigned by a rule that is on.";
  }
};

export type CatalogProgress = {
  lessons: number;
  withMaterial: number;
  rules: number;
  rulesOn: number;
};

/** The two counts that say how far a company's training is set up. */
export const catalogProgress = (
  lessons: readonly Pick<LessonRead, "has_material" | "active">[],
  rules: readonly { active: boolean }[] | undefined,
): CatalogProgress => ({
  lessons: lessons.length,
  withMaterial: lessons.filter((lesson) => lesson.has_material).length,
  rules: rules?.length ?? 0,
  rulesOn: rules?.filter((rule) => rule.active).length ?? 0,
});

/** Where a lesson's own page lives (`app/[org]/company-settings/training/lessons/[lessonUuid]`). */
export const lessonHref = (lessonUuid: string): string =>
  `/company-settings/training/lessons/${lessonUuid}`;

/** The Rules tab filtered to one lesson. */
export const lessonRulesHref = (lessonUuid: string): string =>
  `/company-settings/training?tab=rules&lesson=${lessonUuid}`;
