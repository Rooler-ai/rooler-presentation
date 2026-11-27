/**
 * Operator presentation. `query-config` says which operators a field accepts —
 * this module only knows how to name them, how they carry their value, and how
 * to pick a sensible default. An operator we've never seen still renders (its
 * `$` is stripped) rather than disappearing from the UI.
 */

const OPERATOR_LABELS: Record<string, string> = {
  $eq: "is",
  $ne: "is not",
  $gt: ">",
  $gte: "≥",
  $lt: "<",
  $lte: "≤",
  $contains: "contains",
  $icontains: "contains",
  $ncontains: "does not contain",
  $startswith: "starts with",
  $istartswith: "starts with",
  $endswith: "ends with",
  $iendswith: "ends with",
  $in: "is any of",
  $nin: "is none of",
  $isnull: "is empty",
  $isnotnull: "is not empty",
  $within: "within",
};

function operatorLabel(op: string): string {
  return OPERATOR_LABELS[op] ?? op.replace(/^\$/, "");
}

/** Компактные глифы для сравнения — показываются в чипе у числовых/датовых фильтров. */
const OPERATOR_GLYPHS: Record<string, string> = {
  $eq: "=",
  $ne: "≠",
  $gt: ">",
  $gte: "≥",
  $lt: "<",
  $lte: "≤",
};

export function operatorGlyph(op: string): string {
  return OPERATOR_GLYPHS[op] ?? operatorLabel(op);
}

/** Операторы сравнения в порядке отображения (для числовых/датовых полей). */
export const COMPARISON_OPERATORS = ["$eq", "$ne", "$gt", "$gte", "$lt", "$lte"];

/** Операторы, чьё значение — массив. */
export const ARRAY_OPERATORS = new Set(["$in", "$nin"]);

/**
 * Operators with no value input — the term is the operator itself and the
 * value is a literal `true` on the wire ("has none" / "has one").
 */
export const NO_VALUE_OPERATORS = new Set(["$isnull", "$isnotnull"]);

/** The pair of bounds a range filter writes: `{"$gte": from, "$lte": to}`. */
export const RANGE_FROM_OPERATOR = "$gte";
export const RANGE_TO_OPERATOR = "$lte";

/** Can this field express a "from — to" range? Both bounds must be allowed. */
export function supportsRange(operators: string[]): boolean {
  return operators.includes(RANGE_FROM_OPERATOR) && operators.includes(RANGE_TO_OPERATOR);
}

/**
 * Подобрать оператор по умолчанию для поля исходя из его типа и доступного
 * списка операторов: для enum предпочитаем выбор из множества, для строк —
 * подстроку, иначе — равенство либо первый доступный.
 */
export function defaultOperator(type: string | undefined, operators: string[]): string {
  const prefer =
    type === "enum" ? ["$in", "$eq"] : type === "string" ? ["$contains", "$eq"] : ["$eq"];
  return prefer.find((op) => operators.includes(op)) ?? operators[0] ?? "$eq";
}
