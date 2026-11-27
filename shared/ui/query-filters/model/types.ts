import type {
  EnumValueOption,
  FieldConfig,
  QueryConfig,
  RefConfig,
} from "@/shared/api/generated/models";

export type { EnumValueOption, FieldConfig, QueryConfig, RefConfig };

/**
 * A reference field's picker, narrowed by the host.
 *
 * `params` is ours, not the backend's: `RefConfig` has no scoping field, so a
 * picker over a table that holds several kinds of row (financial types — one
 * table for deductions, pays, accessories and balances) would otherwise search
 * all of them. The host says which kind its board means; see
 * `scopeReferenceField`. Sent on the search request only — resolving one id by
 * its detail route needs no narrowing.
 */
export interface ScopedRefConfig extends RefConfig {
  params?: Record<string, string>;
}

/**
 * Один UI-уровневый предикат фильтра.
 *
 * `value` — строка для скалярных операторов, либо массив строк для
 * множественных (`$in`/`$nin`). Коэрция к числам/булям делается только на
 * этапе сборки серверного параметра (см. `serialize.ts`), чтобы URL-форма
 * оставалась стабильной.
 */
export interface FilterRule {
  /** Локальный идентификатор строки (для React-ключей / адресации). */
  id: string;
  /** Имя поля из `QueryConfig.filterable` (может быть вложенным: `organization.name`). */
  field: string;
  /** Оператор из `FieldConfig.operators` (например `$eq`, `$contains`, `$in`). */
  op: string;
  value: string | string[];
}

/**
 * Презентация значения enum-поля, прокидываемая таблицей (цвета/подписи статусов
 * живут в feature-конфигах, generic-слайс их не знает). Если задана для поля —
 * список рисует подпись + цветную точку как в таблице; иначе fallback на
 * `humanize(value)`.
 */
export interface FilterFieldOption {
  /** Сырое значение enum (то, что уходит в фильтр). */
  value: string;
  /** Человекочитаемая подпись (как в таблице). */
  label: string;
  /** Цвет точки-индикатора (как `TableStatusDot` в таблице). */
  dotColor?: string;
}
