import type {
  RuleOptions,
  RuleRead,
  RulesWrite,
  RuleWrite,
  RuleWriteMatch,
} from "@/shared/api/generated/models";
import {
  TRAINING_RULE_DEFAULT_DUE_DAYS,
  TRAINING_RULE_DELIVERIES,
  TRAINING_RULE_TRIGGERS,
  type TrainingRuleDelivery,
  type TrainingRuleFormValues,
  type TrainingRuleMatchFormValues,
  type TrainingRulesFormValues,
  type TrainingRuleTrigger,
} from "@/shared/schemas";

type MatchKey = keyof TrainingRuleMatchFormValues;

/** The match keys each trigger reads (the backend's `MATCH_KEYS`, `services/lessons.py`). */
export const MATCH_KEYS_BY_TRIGGER: Record<TrainingRuleTrigger, readonly MatchKey[]> = {
  inspection_violation: ["basics", "sms_groups", "codes", "code_prefixes"],
  safety_event: ["event_types"],
  discipline_step: ["behaviors"],
  incident_file: ["fault"],
  onboarding: [],
};

/** `incident_file` fault values (the backend's `FAULT_VALUES`); at fault is its default. */
export const FAULT_OPTIONS = [
  { value: "at_fault", label: "Company at fault" },
  { value: "shared", label: "Shared fault" },
] as const;

const MATCH_KEYS: readonly MatchKey[] = [
  "basics",
  "sms_groups",
  "codes",
  "code_prefixes",
  "fault",
  "behaviors",
  "event_types",
];

export const emptyMatch = (): TrainingRuleMatchFormValues => ({
  basics: [],
  sms_groups: [],
  codes: [],
  code_prefixes: [],
  fault: [],
  behaviors: [],
  event_types: [],
});

/** A fresh match for a trigger: an accident rule starts on "company at fault", everything else empty. */
export const defaultMatchFor = (trigger: TrainingRuleTrigger): TrainingRuleMatchFormValues => ({
  ...emptyMatch(),
  ...(trigger === "incident_file" ? { fault: ["at_fault"] } : {}),
});

const isTrigger = (value: string): value is TrainingRuleTrigger =>
  (TRAINING_RULE_TRIGGERS as readonly string[]).includes(value);

const isDelivery = (value: string): value is TrainingRuleDelivery =>
  (TRAINING_RULE_DELIVERIES as readonly string[]).includes(value);

/** A read's `match` as the form's full shape (a key the trigger doesn't set is an empty list). */
const matchToForm = (match: RuleRead["match"]): TrainingRuleMatchFormValues => {
  const out = emptyMatch();
  for (const key of MATCH_KEYS) out[key] = [...(match[key] ?? [])];
  return out;
};

/** The match the backend reads for this trigger: its keys only, trimmed, de-duplicated, empty lists left out. */
export const matchToWrite = (
  trigger: TrainingRuleTrigger,
  match: TrainingRuleMatchFormValues,
): RuleWriteMatch => {
  const out: RuleWriteMatch = {};
  for (const key of MATCH_KEYS_BY_TRIGGER[trigger]) {
    const values = [...new Set(match[key].map((v) => v.trim()).filter(Boolean))];
    if (values.length > 0) out[key] = values;
  }
  return out;
};

/**
 * One read → the editor's row. An unknown trigger / delivery falls back to the
 * first known one; a rule with no lesson comes in with an empty `lessonUuid`,
 * which the form asks to fill.
 */
export const ruleReadToFormValues = (rule: RuleRead): TrainingRuleFormValues => ({
  uuid: rule.uuid,
  trigger: isTrigger(rule.trigger) ? rule.trigger : "inspection_violation",
  match: matchToForm(rule.match),
  lessonUuid: rule.lesson?.uuid ?? "",
  delivery: isDelivery(rule.delivery) ? rule.delivery : "driver_app",
  dueDays: rule.due_days,
  ownerUuid: rule.owner?.uuid ?? null,
  ownerName: rule.owner?.full_name ?? null,
  active: rule.active,
});

/** The editor's row → `RuleWrite`. */
export const ruleFormToWrite = (rule: TrainingRuleFormValues): RuleWrite => ({
  ...(rule.uuid ? { uuid: rule.uuid } : {}),
  trigger: rule.trigger,
  match: matchToWrite(rule.trigger, rule.match),
  lesson_uuid: rule.lessonUuid,
  delivery: rule.delivery,
  due_days: rule.dueDays,
  owner_uuid: rule.ownerUuid,
  active: rule.active,
});

/** A read straight to its write (what saving an untouched rule sends). */
export const ruleReadToWrite = (rule: RuleRead): RuleWrite =>
  ruleFormToWrite(ruleReadToFormValues(rule));

export const rulesToFormValues = (rules: readonly RuleRead[]): TrainingRulesFormValues => ({
  rules: rules.map(ruleReadToFormValues),
});

/** The PUT body: every rule, in the editor's order. */
export const formValuesToRulesWrite = (values: TrainingRulesFormValues): RulesWrite => ({
  rules: values.rules.map(ruleFormToWrite),
});

/** A new rule row: off, an inspection violation, due in 14 days, in the driver app. */
export const newRuleFormValues = (
  trigger: TrainingRuleTrigger = "inspection_violation",
): TrainingRuleFormValues => ({
  uuid: null,
  trigger,
  match: defaultMatchFor(trigger),
  lessonUuid: "",
  delivery: "driver_app",
  dueDays: TRAINING_RULE_DEFAULT_DUE_DAYS,
  ownerUuid: null,
  ownerName: null,
  active: false,
});

/**
 * "Rule 3: Add Speeding's material before turning this rule on." → the row
 * (0-based) and the message without its prefix. `null` when the message names
 * no rule.
 */
export const parseRuleError = (message: string): { index: number; message: string } | null => {
  const hit = /^\s*Rule (\d+):\s*([\s\S]+)$/.exec(message);
  if (!hit) return null;
  const n = Number(hit[1]);
  if (!Number.isInteger(n) || n < 1) return null;
  return { index: n - 1, message: hit[2]!.trim() };
};

export type GroupedOption = { value: string; label: string; group: string };

/**
 * The SMS violation groups as picker options grouped by BASIC (label from
 * `options.basics`), in the options' order. A value already on the rule that
 * the list doesn't carry stays pickable under "Other".
 */
export const smsGroupOptions = (
  options: Pick<RuleOptions, "basics" | "sms_groups_by_basic">,
  selected: readonly string[] = [],
): GroupedOption[] => {
  const out: GroupedOption[] = [];
  const seen = new Set<string>();
  for (const [basic, groups] of Object.entries(options.sms_groups_by_basic ?? {})) {
    for (const group of groups) {
      if (seen.has(group)) continue;
      seen.add(group);
      out.push({ value: group, label: group, group: options.basics?.[basic] ?? basic });
    }
  }
  for (const value of selected) {
    if (!seen.has(value)) {
      seen.add(value);
      out.push({ value, label: value, group: "Other" });
    }
  }
  return out;
};

/** A `{key: label}` map as options, keeping a selected key the map lacks (shown by its key). */
export const dictOptions = (
  dict: Record<string, string> | undefined,
  selected: readonly string[] = [],
): { value: string; label: string }[] => {
  const out = Object.entries(dict ?? {}).map(([value, label]) => ({ value, label }));
  for (const value of selected) {
    if (!(dict && value in dict)) out.push({ value, label: value });
  }
  return out;
};

/** Which of a rule's match lists carry something — the conditions the row shows. */
export const matchKeysInUse = (
  trigger: TrainingRuleTrigger,
  match: TrainingRuleMatchFormValues,
): MatchKey[] => MATCH_KEYS_BY_TRIGGER[trigger].filter((key) => match[key].length > 0);

export const MATCH_KEY_LABELS: Record<MatchKey, string> = {
  basics: "BASICs",
  sms_groups: "SMS violation groups",
  codes: "Exact codes",
  code_prefixes: "Codes starting with",
  fault: "Fault",
  behaviors: "Behaviors",
  event_types: "Event types",
};

const listSummary = (labels: readonly string[], shown = 2): string => {
  if (labels.length <= shown) return labels.join(", ");
  return `${labels.slice(0, shown).join(", ")} +${labels.length - shown}`;
};

/**
 * One line for what a rule matches: "Speeding Related, Speeding 2 +2" for an
 * inspection rule (its lists joined), "Company at fault" for an accident, "Every
 * new hire" for onboarding, "Anything" when a trigger that takes a match has
 * none (the backend refuses to switch such a rule on).
 */
export const ruleMatchSummary = (
  trigger: TrainingRuleTrigger,
  match: TrainingRuleMatchFormValues,
  options: Pick<RuleOptions, "basics" | "event_types" | "behaviors">,
): string => {
  if (trigger === "onboarding") return "Every new hire";
  const parts: string[] = [];
  for (const key of matchKeysInUse(trigger, match)) {
    const values = match[key];
    const labels =
      key === "basics"
        ? values.map((v) => options.basics?.[v] ?? v)
        : key === "event_types"
          ? values.map((v) => options.event_types?.[v] ?? v)
          : key === "behaviors"
            ? values.map((v) => options.behaviors?.[v] ?? v)
            : key === "fault"
              ? values.map((v) => FAULT_OPTIONS.find((o) => o.value === v)?.label ?? v)
              : key === "code_prefixes"
                ? values.map((v) => `${v}…`)
                : values;
    parts.push(listSummary(labels));
  }
  return parts.length > 0 ? parts.join(" · ") : "Anything";
};

/** "Inspection violation", "Accident at fault" … from the API's trigger labels, the key as the fallback. */
export const ruleTriggerLabel = (
  trigger: TrainingRuleTrigger,
  options: Pick<RuleOptions, "triggers">,
): string => options.triggers?.[trigger] ?? trigger;

export const ruleDeliveryLabel = (
  delivery: TrainingRuleDelivery,
  options: Pick<RuleOptions, "deliveries">,
): string => options.deliveries?.[delivery] ?? delivery;

/** A rule just added and not touched since: what `newRuleFormValues()` gives, by value. */
export const isUntouchedNewRule = (rule: TrainingRuleFormValues): boolean =>
  rule.uuid === null &&
  JSON.stringify(ruleFormToWrite(rule)) === JSON.stringify(ruleFormToWrite(newRuleFormValues()));

/**
 * Whether the editor holds something to save: the rows as they would go to
 * the server, against the read's — a new rule nobody has filled in yet
 * doesn't count (nothing to save, and nothing that could be), so "Add rule"
 * alone doesn't raise the save card. Order counts, as the PUT keeps it.
 */
export const rulesHaveChanges = (
  values: readonly TrainingRuleFormValues[],
  read: readonly RuleRead[],
): boolean => {
  const current = values.filter((rule) => !isUntouchedNewRule(rule)).map(ruleFormToWrite);
  const loaded = read.map(ruleReadToWrite);
  return JSON.stringify(current) !== JSON.stringify(loaded);
};
