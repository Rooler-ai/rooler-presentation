import { ARRAY_OPERATORS, NO_VALUE_OPERATORS } from "./operators";
import type { FilterRule, QueryConfig } from "./types";

/**
 * Привести строковое значение к JS-типу под серверный фильтр. Коэрция включается
 * только когда передан `config` (т.е. при сборке API-параметра); для URL-формы
 * `config` не передаётся, и значения остаются строками — так URL стабилен и не
 * меняется после догрузки `query-config`.
 */
function coerce(value: string, type: string | undefined): unknown {
  if (type === "integer" || type === "number") {
    const n = Number(value);
    return value.trim() !== "" && Number.isFinite(n) ? n : value;
  }
  if (type === "boolean") return value === "true";
  return value;
}

/**
 * Собрать правила в объект фильтров вида
 * `{"status":{"$eq":"active"},"year":{"$gte":2020}}` и сериализовать в JSON.
 * Возвращает `undefined`, если активных правил нет.
 *
 * @param config — если передан, значения коэрцятся по типам полей (API-форма);
 *                 если нет — значения остаются строками (URL-форма).
 */
export function rulesToFiltersParam(rules: FilterRule[], config?: QueryConfig): string | undefined {
  const obj: Record<string, Record<string, unknown>> = {};

  for (const rule of rules) {
    if (!rule.field || !rule.op) continue;
    const type = config?.filterable?.[rule.field]?.type;

    let value: unknown;
    if (NO_VALUE_OPERATORS.has(rule.op)) {
      value = true;
    } else if (ARRAY_OPERATORS.has(rule.op)) {
      const arr = (
        Array.isArray(rule.value)
          ? rule.value
          : String(rule.value)
              .split(",")
              .map((s) => s.trim())
      ).filter((s) => s !== "");
      if (arr.length === 0) continue;
      value = arr.map((v) => coerce(v, type));
    } else {
      const raw = Array.isArray(rule.value) ? (rule.value[0] ?? "") : rule.value;
      if (raw === "") continue;
      value = coerce(raw, type);
    }

    (obj[rule.field] ??= {})[rule.op] = value;
  }

  return Object.keys(obj).length > 0 ? JSON.stringify(obj) : undefined;
}

/**
 * Слить два JSON-параметра `filters` в один объект. При конфликте ключей
 * побеждает `b` — внешние правила (панель) поверх внутренних. Невалидный JSON
 * в любом из аргументов → возвращается `b` как есть.
 */
export function mergeFiltersJson(
  a: string | undefined,
  b: string | null | undefined,
): string | undefined {
  if (!a) return b ?? undefined;
  if (!b) return a;
  try {
    const merged = { ...JSON.parse(a), ...JSON.parse(b) };
    return Object.keys(merged).length ? JSON.stringify(merged) : undefined;
  } catch {
    return b;
  }
}

/**
 * Разобрать строку `filters` (из URL или API-формы) обратно в правила.
 * Невалидный JSON → пустой список (фильтры просто игнорируются).
 */
export function rulesFromFiltersParam(param: string | null | undefined): FilterRule[] {
  if (!param) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(param);
  } catch {
    return [];
  }
  if (!parsed || typeof parsed !== "object") return [];

  const rules: FilterRule[] = [];
  let i = 0;
  for (const [field, ops] of Object.entries(parsed as Record<string, unknown>)) {
    if (!ops || typeof ops !== "object") continue;
    for (const [op, raw] of Object.entries(ops as Record<string, unknown>)) {
      let value: string | string[];
      if (Array.isArray(raw)) value = raw.map(String);
      else if (raw === true && NO_VALUE_OPERATORS.has(op)) value = "";
      else value = String(raw);
      rules.push({ id: `r${i++}`, field, op, value });
    }
  }
  return rules;
}
