import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  oshaRecordkeepingGetHomeTerminal,
  oshaRecordkeepingPutHomeTerminal,
} from "@/shared/api/generated/osha-recordkeeping/osha-recordkeeping";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui";

import { driversKeys } from "../api/query-keys";

/**
 * The driver's home terminal (`GET /safety/drivers/{uuid}/home-terminal`,
 * `driver:read`): a company site with the `home_terminal` role. `is_default`
 * = none was chosen and the company's only home-terminal site stands in.
 *
 * A pool driver (no company) is a 404 there, so `enabled` stays off for one.
 */
export function useDriverHomeTerminalQuery(driverUuid: string, options?: { enabled?: boolean }) {
  const canRead = useCan(PERMISSIONS.DRIVER_READ);
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: driversKeys.homeTerminal(scopeKey, driverUuid),
    queryFn: () => oshaRecordkeepingGetHomeTerminal(driverUuid),
    enabled: canRead && Boolean(scopeKey) && Boolean(driverUuid) && (options?.enabled ?? true),
  });
}

/**
 * `PUT /safety/drivers/{uuid}/home-terminal` (`driver:update`): a site uuid
 * with the `home_terminal` role, or `null` to clear the choice (the company's
 * only home-terminal site then stands in). The answer is the fresh read, so it
 * goes straight into the cache.
 */
export function useSetDriverHomeTerminalMutation(driverUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (terminalUuid: string | null) =>
      oshaRecordkeepingPutHomeTerminal(driverUuid, { terminal_uuid: terminalUuid }),
    onSuccess: (data) => {
      queryClient.setQueryData(driversKeys.homeTerminal(scopeKey, driverUuid), data);
    },
    onError: (error) => showApiErrorToast(error, "Could not change the home terminal."),
  });
}
