import { z } from "zod";

/**
 * Administration › Safety › Training (safety handoff 15 "Settings") — the
 * lesson catalog (`/settings/safety/training-lessons`) and the training rules
 * (`/settings/safety/training-rules`). Limits mirror the backend's
 * `app/safety/training/schemas/lessons.py` + `services/lessons.py`.
 */

export const TRAINING_LESSON_TITLE_MAX = 120;
export const TRAINING_LESSON_DESCRIPTION_MAX = 4000;
export const TRAINING_LESSON_DEFAULT_PASS_MARK = 80;
export const TRAINING_LESSON_MAX_MINUTES = 600;
export const TRAINING_QUIZ_MAX_QUESTIONS = 50;
export const TRAINING_QUIZ_MIN_CHOICES = 2;
export const TRAINING_QUIZ_MAX_CHOICES = 8;
export const TRAINING_LESSON_FILE_MAX_BYTES = 50 * 1024 * 1024;
export const TRAINING_RULE_DEFAULT_DUE_DAYS = 14;
export const TRAINING_RULE_MAX_DUE_DAYS = 180;

/** `^[a-z]{2}(-[A-Z]{2})?$` — the backend's `LANGUAGES_RE` (en, ru, pt-BR). */
export const TRAINING_LANGUAGE_RE = /^[a-z]{2}(-[A-Z]{2})?$/;
const WEB_LINK_RE = /^https?:\/\//i;

const passMarkMessage = "Enter a whole number from 1 to 100.";
const minutesMessage = `Enter a whole number from 1 to ${TRAINING_LESSON_MAX_MINUTES}, or leave it empty.`;
const dueDaysMessage = `Enter a whole number from 1 to ${TRAINING_RULE_MAX_DUE_DAYS}.`;

const titleField = z
  .string()
  .trim()
  .min(1, "Name the lesson.")
  .max(TRAINING_LESSON_TITLE_MAX, `Keep the title under ${TRAINING_LESSON_TITLE_MAX} characters.`);

const passMarkField = z
  .number({ error: passMarkMessage })
  .int(passMarkMessage)
  .min(1, passMarkMessage)
  .max(100, passMarkMessage);

/** `null` = no length given (the number input's empty `NaN` is mapped to `null` by the form). */
const minutesField = z
  .number({ error: minutesMessage })
  .int(minutesMessage)
  .min(1, minutesMessage)
  .max(TRAINING_LESSON_MAX_MINUTES, minutesMessage)
  .nullable();

/** "Add lesson": the title (409 "There's already a lesson named …" lands on it), pass mark, minutes. */
export const trainingLessonCreateFormSchema = z.object({
  title: titleField,
  passMark: passMarkField,
  minutes: minutesField,
});

export type TrainingLessonCreateFormValues = z.infer<typeof trainingLessonCreateFormSchema>;

const lessonFileSchema = z.object({
  uuid: z.string(),
  name: z.string(),
  contentType: z.string().nullable(),
  /** Display only; the PATCH sends `file_uuids`. */
  size: z.number().nullable(),
  /** Display only; the API's link, valid for 1 hour from the read. */
  downloadUrl: z.string().nullable(),
});

const lessonLinkSchema = z.object({
  label: z.string().trim().max(120, "Keep the label under 120 characters."),
  url: z
    .string()
    .trim()
    .min(1, "Enter the link.")
    .max(1000, "Keep the link under 1000 characters.")
    .regex(WEB_LINK_RE, "Start the link with https://"),
});

const quizQuestionSchema = z
  .object({
    /** Kept when editing (the driver app's answers point at it); `null` on a new one — the backend makes it. */
    id: z.string().nullable(),
    text: z
      .string()
      .trim()
      .min(1, "Write the question.")
      .max(2000, "Keep it under 2000 characters."),
    choices: z.array(z.string().trim().max(500, "Keep each answer under 500 characters.")),
    /** The right choice's index; `null` until one is marked. */
    answer: z.number().int().nullable(),
  })
  .superRefine((question, ctx) => {
    if (
      question.choices.length < TRAINING_QUIZ_MIN_CHOICES ||
      question.choices.length > TRAINING_QUIZ_MAX_CHOICES
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["choices"],
        message: `Give ${TRAINING_QUIZ_MIN_CHOICES} to ${TRAINING_QUIZ_MAX_CHOICES} answers to pick from.`,
      });
    }
    question.choices.forEach((choice, index) => {
      if (!choice) {
        ctx.addIssue({ code: "custom", path: ["choices", index], message: "Fill in the answer." });
      }
    });
    if (
      question.answer === null ||
      question.answer < 0 ||
      question.answer >= question.choices.length
    ) {
      ctx.addIssue({ code: "custom", path: ["answer"], message: "Mark which answer is right." });
    }
  });

const quizSchema = z
  .object({
    kind: z.enum(["none", "questions", "external"]),
    externalUrl: z.string().trim().max(1000, "Keep the link under 1000 characters."),
    questions: z
      .array(quizQuestionSchema)
      .max(
        TRAINING_QUIZ_MAX_QUESTIONS,
        `A quiz has at most ${TRAINING_QUIZ_MAX_QUESTIONS} questions.`,
      ),
  })
  .superRefine((quiz, ctx) => {
    if (quiz.kind === "questions" && quiz.questions.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["questions"],
        message: "Add the quiz questions, or pick another quiz kind.",
      });
    }
    if (quiz.kind === "external" && !WEB_LINK_RE.test(quiz.externalUrl)) {
      ctx.addIssue({
        code: "custom",
        path: ["externalUrl"],
        message: "Give the quiz's web link (https://…).",
      });
    }
  });

/** A published SOP version as the version's material (`sop_version_uuid`; read as `variants[].sop`). */
const lessonSopSchema = z.object({
  sopUuid: z.string(),
  title: z.string(),
  version: z.number().nullable(),
  versionUuid: z.string().min(1),
});

const lessonVariantSchema = z.object({
  language: z.string().trim().regex(TRAINING_LANGUAGE_RE, "Use a language code like en or ru."),
  files: z.array(lessonFileSchema),
  links: z.array(lessonLinkSchema),
  quiz: quizSchema,
  /** Optional so forms built before SOP material (and their tests) still type-check; `null` = none. */
  sop: lessonSopSchema.nullable().optional(),
});

/**
 * The lesson editor. `variants` is the whole list of language versions: the
 * PATCH replaces them all, so the form always holds every one.
 */
export const trainingLessonFormSchema = z
  .object({
    title: titleField,
    description: z
      .string()
      .max(
        TRAINING_LESSON_DESCRIPTION_MAX,
        `Keep the description under ${TRAINING_LESSON_DESCRIPTION_MAX} characters.`,
      ),
    topicKeys: z.array(z.string()),
    passMark: passMarkField,
    minutes: minutesField,
    active: z.boolean(),
    variants: z.array(lessonVariantSchema),
  })
  .superRefine((values, ctx) => {
    const seen = new Set<string>();
    values.variants.forEach((variant, index) => {
      if (seen.has(variant.language)) {
        ctx.addIssue({
          code: "custom",
          path: ["variants", index, "language"],
          message: "This language is listed twice.",
        });
      }
      seen.add(variant.language);
    });
  });

export type TrainingLessonFormValues = z.infer<typeof trainingLessonFormSchema>;
export type TrainingLessonVariantFormValues = TrainingLessonFormValues["variants"][number];
export type TrainingLessonSopFormValues = NonNullable<TrainingLessonVariantFormValues["sop"]>;
export type TrainingQuizQuestionFormValues =
  TrainingLessonVariantFormValues["quiz"]["questions"][number];

export const TRAINING_RULE_TRIGGERS = [
  "inspection_violation",
  "safety_event",
  "incident_file",
  "onboarding",
  "discipline_step",
] as const;

export const TRAINING_RULE_DELIVERIES = ["driver_app", "call", "in_person"] as const;

/**
 * What a rule matches, one list per key; the write keeps only the keys its
 * trigger reads (`MATCH_KEYS` in the backend's `services/lessons.py`).
 */
const ruleMatchSchema = z.object({
  basics: z.array(z.string()),
  sms_groups: z.array(z.string()),
  codes: z.array(z.string()),
  code_prefixes: z.array(z.string()),
  fault: z.array(z.string()),
  behaviors: z.array(z.string()),
  event_types: z.array(z.string()),
});

const trainingRuleSchema = z.object({
  /** An existing rule's uuid (kept on save); `null` = a new rule. */
  uuid: z.string().nullable(),
  trigger: z.enum(TRAINING_RULE_TRIGGERS),
  match: ruleMatchSchema,
  lessonUuid: z.string().min(1, "Pick the lesson."),
  delivery: z.enum(TRAINING_RULE_DELIVERIES),
  dueDays: z
    .number({ error: dueDaysMessage })
    .int(dueDaysMessage)
    .min(1, dueDaysMessage)
    .max(TRAINING_RULE_MAX_DUE_DAYS, dueDaysMessage),
  /** The rule's coach; `null` = the company's coaching owner, else the safety manager. */
  ownerUuid: z.string().nullable(),
  /** The coach's name from the read, so the picker shows it before its list loads. */
  ownerName: z.string().nullable(),
  active: z.boolean(),
});

/** The rules editor: the whole ordered list (PUT replaces it; rules left out are removed). */
export const trainingRulesFormSchema = z.object({
  rules: z.array(trainingRuleSchema),
});

export type TrainingRulesFormValues = z.infer<typeof trainingRulesFormSchema>;
export type TrainingRuleFormValues = TrainingRulesFormValues["rules"][number];
export type TrainingRuleMatchFormValues = TrainingRuleFormValues["match"];
export type TrainingRuleTrigger = (typeof TRAINING_RULE_TRIGGERS)[number];
export type TrainingRuleDelivery = (typeof TRAINING_RULE_DELIVERIES)[number];
