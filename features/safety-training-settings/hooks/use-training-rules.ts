"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { RulesWrite } from "@/shared/api/generated/models";
import {
  settingsSafetyTrainingGetTrainingRules,
  settingsSafetyTrainingSaveTrainingRules,
} from "@/shared/api/generated/settings-—-safety-training/settings-—-safety-training";
import { useScopeKey } from "@/shared/tenancy";

import { trainingSettingsKeys } from "../api/query-keys";
import { useTrainingSettingsAccess } from "./use-training-access";

/** `GET /settings/safety/training-rules` → `{rules, options, repeat_window_days}`. */
export function useTrainingRules() {
  const scopeKey = useScopeKey();
  const { canRead } = useTrainingSettingsAccess();
  return useQuery({
    queryKey: trainingSettingsKeys.rules(scopeKey),
    queryFn: () => settingsSafetyTrainingGetTrainingRules(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * `PUT /settings/safety/training-rules` — the whole ordered list (rules left
 * out are removed). The answer replaces the cached read; the catalog's rule
 * counts refetch. The editor handles a failure itself ("Rule 3: …").
 */
export function useSaveTrainingRules() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["safety", "training-settings", "rules", "save"],
    mutationFn: (body: RulesWrite) => settingsSafetyTrainingSaveTrainingRules(body),
    onSuccess: (read) => {
      queryClient.setQueryData(trainingSettingsKeys.rules(scopeKey), read);
      void queryClient.invalidateQueries({ queryKey: trainingSettingsKeys.lessons(scopeKey) });
    },
  });
}
