import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { DisciplineLadderRead, DisciplineLadderUpdate } from "@/shared/api/generated/models";
import {
  settingsSafetyListDisciplineLadders,
  settingsSafetySaveDisciplineLadder,
} from "@/shared/api/generated/settings-—-safety/settings-—-safety";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { safetyEventKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/** `GET /settings/safety/discipline-ladders` — one ladder per behavior. */
export function useDisciplineLadders() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  return useQuery({
    queryKey: safetyEventKeys.disciplineLadders(scopeKey),
    queryFn: () => settingsSafetyListDisciplineLadders(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * `PUT /settings/safety/discipline-ladders/{behavior_key}`. The card handles a
 * failure itself (422 → the server's sentence, a toast otherwise); a success
 * swaps the ladder into the list and refreshes everything under the events root
 * (the driver's discipline view reads the ladders too).
 */
export function useSaveDisciplineLadder() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["safety-events", "discipline-ladders", "save"],
    mutationFn: ({ behaviorKey, body }: { behaviorKey: string; body: DisciplineLadderUpdate }) =>
      settingsSafetySaveDisciplineLadder(behaviorKey, body),
    onSuccess: (saved) => {
      queryClient.setQueryData<DisciplineLadderRead[]>(
        safetyEventKeys.disciplineLadders(scopeKey),
        (list) =>
          list?.map((ladder) => (ladder.behavior_key === saved.behavior_key ? saved : ladder)),
      );
      return queryClient.invalidateQueries({ queryKey: safetyEventKeys.root(scopeKey) });
    },
  });
}
