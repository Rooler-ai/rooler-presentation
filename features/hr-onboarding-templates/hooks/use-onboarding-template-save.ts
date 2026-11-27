"use client";

import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOnboardingTemplatesApi } from "../api/requests";
import { hrOnboardingTemplatesKeys } from "../api/query-keys";
import {
  buildStageDiff,
  buildTaskDiff,
  buildTemplateMetaPatch,
  type DraftTemplate,
} from "../model/builder-state";

/**
 * Orchestrates the minimal sequence of REST calls needed to push a template
 * draft up to the backend:
 *   1. PATCH /templates/{uuid}    — top-level metadata (if changed)
 *   2. DELETE removed stages       — issued first to free up sequence slots
 *   3. POST new stages             — payload includes their tasks
 *   4. PATCH updated stages
 *   5. DELETE removed tasks
 *   6. POST new tasks (in existing stages)
 *   7. PATCH updated tasks
 *
 * The order matters: deletes go before creates so a stage can be removed and
 * re-added with the same title in the same save without unique-constraint
 * collisions on the backend.
 */
export function useOnboardingTemplateSave(templateUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const [isSaving, setIsSaving] = useState(false);

  const save = useCallback(
    async (draft: DraftTemplate, baseline: DraftTemplate) => {
      setIsSaving(true);
      try {
        const metaPatch = buildTemplateMetaPatch(draft, baseline);
        if (metaPatch) {
          await hrOnboardingTemplatesApi.update(templateUuid, metaPatch.data);
        }

        const stageDiff = buildStageDiff(draft, baseline);
        for (const uuid of stageDiff.removed) {
          await hrOnboardingTemplatesApi.removeStage(uuid);
        }
        for (const { stage } of stageDiff.created) {
          await hrOnboardingTemplatesApi.addStage(templateUuid, stage);
        }
        for (const { uuid, data } of stageDiff.updated) {
          await hrOnboardingTemplatesApi.updateStage(uuid, data);
        }

        const taskDiff = buildTaskDiff(draft, baseline);
        for (const uuid of taskDiff.removed) {
          await hrOnboardingTemplatesApi.removeTask(uuid);
        }
        for (const { stageUuid, data } of taskDiff.created) {
          await hrOnboardingTemplatesApi.addTask(stageUuid, data);
        }
        for (const { uuid, data } of taskDiff.updated) {
          await hrOnboardingTemplatesApi.updateTask(uuid, data);
        }

        await queryClient.invalidateQueries({
          queryKey: hrOnboardingTemplatesKeys.all(scopeKey),
        });
      } finally {
        setIsSaving(false);
      }
    },
    [scopeKey, queryClient, templateUuid],
  );

  return { save, isSaving };
}
