"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  hrHiringSettingsAddOrientationTopic,
  hrHiringSettingsDeleteOrientationTopic,
  hrHiringSettingsUpdateOrientationTopic,
} from "@/shared/api/generated/hr-hiring-settings/hr-hiring-settings";
import type {
  OrientationTopicCreate,
  OrientationTopicsRead,
  OrientationTopicUpdate,
} from "@/shared/api/generated/models";
import { showApiErrorToast } from "@/shared/ui";

import { hrHiringSettingsKeys } from "../api/query-keys";
import { topicFailureMessage } from "../lib/orientation-topics";
import type { HiringPositionType } from "../model/types";
import { useScopeKey } from "@/shared/tenancy";

export type TopicMutationOptions = {
  /** Errors the caller shows itself (the dialog's root line) — no toast for those. */
  handlesError?: (error: unknown) => boolean;
  /** The saved topics' settings version — the page form adopts it as its base when it is next. */
  onSaved?: (read: OrientationTopicsRead) => void;
};

/**
 * Orientation topics save immediately — each change is its own settings version
 * (guide 11), outside the page form. The settings GET carries the topics, so every
 * change refetches it (awaited, so the list doesn't flicker back); the form re-seeds
 * from it only while it is clean.
 */
const useTopicMutation = <TVariables>(
  positionType: HiringPositionType,
  action: string,
  mutationFn: (variables: TVariables) => Promise<OrientationTopicsRead>,
  fallback: string,
  { handlesError, onSaved }: TopicMutationOptions,
) => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["hr-hiring-settings", "orientation-topics", action],
    mutationFn,
    onSuccess: async (read) => {
      onSaved?.(read);
      await queryClient.invalidateQueries({
        queryKey: hrHiringSettingsKeys.settings(scopeKey, positionType),
      });
    },
    onError: (error) => {
      if (handlesError?.(error)) return;
      showApiErrorToast(error, topicFailureMessage(error, fallback));
    },
  });
};

export const useAddOrientationTopicMutation = (
  positionType: HiringPositionType,
  options: TopicMutationOptions = {},
) =>
  useTopicMutation(
    positionType,
    "add",
    (body: OrientationTopicCreate) =>
      hrHiringSettingsAddOrientationTopic(body, { position_type: positionType }),
    "Could not add the topic.",
    options,
  );

export const useUpdateOrientationTopicMutation = (
  positionType: HiringPositionType,
  options: TopicMutationOptions = {},
) =>
  useTopicMutation(
    positionType,
    "update",
    ({ key, body }: { key: string; body: OrientationTopicUpdate }) =>
      hrHiringSettingsUpdateOrientationTopic(key, body, { position_type: positionType }),
    "Could not save the topic.",
    options,
  );

export const useDeleteOrientationTopicMutation = (
  positionType: HiringPositionType,
  options: TopicMutationOptions = {},
) =>
  useTopicMutation(
    positionType,
    "delete",
    (key: string) => hrHiringSettingsDeleteOrientationTopic(key, { position_type: positionType }),
    "Could not remove the topic.",
    options,
  );
