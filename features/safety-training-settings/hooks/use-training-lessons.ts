"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { LessonCreate, LessonRead, LessonUpdate } from "@/shared/api/generated/models";
import {
  settingsSafetyTrainingCreateTrainingLesson,
  settingsSafetyTrainingGetTrainingLesson,
  settingsSafetyTrainingListTrainingLessons,
  settingsSafetyTrainingUpdateTrainingLesson,
  settingsSafetyTrainingUploadTrainingLessonFile,
} from "@/shared/api/generated/settings-—-safety-training/settings-—-safety-training";
import { safetyKeys } from "@/entities/safety";
import { useScopeKey } from "@/shared/tenancy";

import { trainingSettingsKeys } from "../api/query-keys";
import { useTrainingSettingsAccess } from "./use-training-access";

/**
 * `GET /settings/safety/training-lessons?active=` — the catalog by title
 * (`active: null` = every lesson). The first call fills in Rooler's starter
 * catalog, so the rules read right after sees it too.
 */
export function useTrainingLessons(active: boolean | null = null) {
  const scopeKey = useScopeKey();
  const { canRead } = useTrainingSettingsAccess();
  return useQuery({
    queryKey: trainingSettingsKeys.lessonList(scopeKey, active),
    queryFn: () =>
      settingsSafetyTrainingListTrainingLessons(active === null ? undefined : { active }),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** `GET /settings/safety/training-lessons/{uuid}` — one lesson, quiz answers included. */
export function useTrainingLesson(lessonUuid: string | null) {
  const scopeKey = useScopeKey();
  const { canRead } = useTrainingSettingsAccess();
  return useQuery({
    queryKey: trainingSettingsKeys.lesson(scopeKey, lessonUuid ?? ""),
    queryFn: () => settingsSafetyTrainingGetTrainingLesson(lessonUuid as string),
    enabled: Boolean(scopeKey) && canRead && Boolean(lessonUuid),
  });
}

/**
 * A lesson write changes the catalog rows (material, counts) and the rules'
 * `problem` / lesson chips (turning a lesson off switches its rules off), so
 * both refetch; the answer replaces the cached detail.
 */
function useAfterLessonWrite() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (read: LessonRead) => {
    queryClient.setQueryData(trainingSettingsKeys.lesson(scopeKey, read.uuid), read);
    void queryClient.invalidateQueries({ queryKey: trainingSettingsKeys.lessons(scopeKey) });
    void queryClient.invalidateQueries({ queryKey: trainingSettingsKeys.rules(scopeKey) });
    // The Assign a lesson picker (Coaching & training) keeps its own list.
    void queryClient.invalidateQueries({
      queryKey: safetyKeys.sub(scopeKey, "events", "training-lessons"),
    });
  };
}

/** `POST /settings/safety/training-lessons` — 409 when the title is taken (the dialog shows it on the title). */
export function useCreateTrainingLesson() {
  const afterWrite = useAfterLessonWrite();
  return useMutation({
    mutationKey: ["safety", "training-settings", "lessons", "create"],
    mutationFn: (body: LessonCreate) => settingsSafetyTrainingCreateTrainingLesson(body),
    onSuccess: afterWrite,
  });
}

/** `PATCH /settings/safety/training-lessons/{uuid}` — `variants`, when sent, replaces every language version. */
export function useUpdateTrainingLesson() {
  const afterWrite = useAfterLessonWrite();
  return useMutation({
    mutationKey: ["safety", "training-settings", "lessons", "update"],
    mutationFn: (vars: { lessonUuid: string; body: LessonUpdate }) =>
      settingsSafetyTrainingUpdateTrainingLesson(vars.lessonUuid, vars.body),
    onSuccess: afterWrite,
  });
}

/**
 * `POST /settings/safety/training-lessons/{uuid}/files` (multipart `file`,
 * 50 MB) → `{uuid, name, content_type}`; the uuid goes into a version's
 * `file_uuids`. The upload alone changes nothing the user sees until the
 * lesson is saved, so nothing is invalidated here.
 */
export function useUploadTrainingLessonFile() {
  return useMutation({
    mutationKey: ["safety", "training-settings", "lessons", "upload"],
    mutationFn: (vars: { lessonUuid: string; file: File }) =>
      settingsSafetyTrainingUploadTrainingLessonFile(vars.lessonUuid, { file: vars.file }),
  });
}
