"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { FormProvider, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { HiringScores, ScoreSettingsRead } from "@/shared/api/generated/models";
import { hiringScoresFormSchema } from "@/shared/schemas";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { IconAlertTriangle } from "@/shared/ui/icons";
import { SettingsFormLock, SettingsSaveBar } from "@/shared/ui/settings-page";

import { useSaveScoreSettingsMutation } from "../../hooks/use-score-settings";
import {
  applyHiringScoresServerErrors,
  NO_SCORE_WARNINGS,
  readScoreSettingsSaveFailure,
  SAVE_SCORES_FALLBACK,
  SERVER_ROOT_ERROR,
  splitHiringScoresWarnings,
  type ScoreWarnings,
} from "../../lib/server-errors";
import {
  hiringScoresToFormValues,
  hiringScoresToUpdate,
  type HiringScoresValues,
} from "../../model/hiring-scores";
import type { ScorePositionType } from "../../model/position-types";
import { ScoresSection } from "./scores-section";
import { ScoreWarningsProvider } from "./warnings-context";

type Values = HiringScoresValues;

export type HiringSafetyScoresFormProps = {
  positionType: ScorePositionType;
  /** The latest `GET /scores/settings` (refetches and the other tab's saves included). */
  settings: ScoreSettingsRead;
  /** `company_config:update`. */
  canEdit: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  /** Right of the section title — the position type switch. */
  action?: ReactNode;
};

/**
 * Administration › Scoring › Hiring and safety: one position type's hiring score
 * and driver safety score settings, `PUT /scores/settings` with
 * `{position_types: {<type>: only what changed}}` (`hiringScoresToUpdate`). The
 * answer is the whole settings object and lands in the shared cache. A 422's
 * fields (named `position_types.<type>.…`) land on the form; its warnings show
 * on their rows until edited. Read-only without `company_config:update`.
 */
export function HiringSafetyScoresForm({
  positionType,
  settings,
  canEdit,
  onDirtyChange,
  action,
}: HiringSafetyScoresFormProps) {
  const formId = useId();
  const save = useSaveScoreSettingsMutation();
  const [warnings, setWarnings] = useState<ScoreWarnings>(NO_SCORE_WARNINGS);

  const scores = settings.position_types?.[positionType];
  const form = useForm<Values>({
    resolver: zodResolver(hiringScoresFormSchema) as unknown as Resolver<Values>,
    defaultValues: hiringScoresToFormValues(settings, positionType),
    mode: "onTouched",
  });
  const { isDirty, dirtyFields, errors } = form.formState;

  // A refetch or the other tab's save re-seeds a clean form only — unsaved edits
  // are never wiped.
  const loaded = useRef<HiringScores | undefined>(scores);
  useEffect(() => {
    if (scores === loaded.current || isDirty) return;
    loaded.current = scores;
    form.reset(hiringScoresToFormValues(settings, positionType));
  }, [scores, settings, positionType, isDirty, form]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const onSubmit = form.handleSubmit(
    async (values) => {
      form.clearErrors(SERVER_ROOT_ERROR);
      const body = hiringScoresToUpdate(values, dirtyFields, positionType);
      if (!body) {
        form.reset(values);
        return;
      }
      try {
        const read = await save.mutateAsync(body);
        loaded.current = read.position_types?.[positionType];
        form.reset(hiringScoresToFormValues(read, positionType));
        setWarnings(NO_SCORE_WARNINGS);
        showSuccessToast("Score settings saved.");
      } catch (error) {
        const failure = readScoreSettingsSaveFailure(error);
        if (failure?.kind === "validation") {
          applyHiringScoresServerErrors(failure.errors, form.setError, values, positionType);
          setWarnings(splitHiringScoresWarnings(failure.warnings, values, positionType));
          showApiErrorToast(error, failure.message);
          return;
        }
        if (failure?.kind === "message") {
          form.setError(SERVER_ROOT_ERROR, { type: "server", message: failure.message });
        }
        showApiErrorToast(error, SAVE_SCORES_FALLBACK);
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  const onDiscard = () => {
    form.reset();
    form.clearErrors();
  };

  const rootError = errors.root?.server?.message;
  const generalWarnings = warnings.general.join(" ");

  return (
    <ScoreWarningsProvider value={warnings}>
      <SettingsFormLock locked={!canEdit || save.isPending}>
        <FormProvider {...form}>
          <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
            {rootError ? (
              <p role="alert" className="text-sm text-accent-red">
                {rootError}
              </p>
            ) : null}
            {generalWarnings ? (
              <p className="flex items-center gap-2 text-sm text-accent-orange">
                <IconAlertTriangle className="size-5 shrink-0" aria-hidden />
                {generalWarnings}
              </p>
            ) : null}
            <ScoresSection action={action} />
          </form>
          {canEdit ? (
            <SettingsSaveBar
              formId={formId}
              isDirty={isDirty}
              isSaving={save.isPending}
              onDiscard={onDiscard}
            />
          ) : null}
        </FormProvider>
      </SettingsFormLock>
    </ScoreWarningsProvider>
  );
}
