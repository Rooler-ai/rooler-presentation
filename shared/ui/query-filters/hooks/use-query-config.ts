import { useQuery } from "@tanstack/react-query";
import { withCompanyReference } from "../model/company-reference";
import type { QueryConfig } from "../model/types";

/**
 * Загрузить метаданные фильтров (`GET /{entity}/query-config`). Это статичное
 * описание возможностей эндпоинта, поэтому кэшируется бессрочно и шарится между
 * всеми таблицами одной сущности.
 *
 * @param entity  — стабильный ключ сущности (`"trucks"`, `"trailers"`, …).
 * @param fetcher — генерённая orval-функция (`trucksTrucksQueryConfig` и т.п.).
 * @param options — `enabled: false` для таблиц, которым конфиг нужен лишь в
 *                  отдельном режиме (например, только при scoped-фильтре).
 */
export function useQueryConfig(
  entity: string,
  fetcher: () => Promise<QueryConfig>,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: ["query-config", entity],
    queryFn: fetcher,
    // `company.uuid` arrives as a text field — offer it as a company picker.
    select: withCompanyReference,
    staleTime: Infinity,
    gcTime: Infinity,
    enabled: options.enabled !== false,
  });
}
