"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { UserMessageCreate, UserMessageUpdate } from "@/shared/api/generated/models";

import { userMessagesApi } from "../api/user-messages";
import { userMessageKeys } from "../api/query-keys";

const useInvalidateUserMessages = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: userMessageKeys.all(scopeKey) });
};

/**
 * Create fails with 400 on a duplicate `message_type`, on invalid Jinja2, and
 * on a variable outside the whitelist. All three arrive as a `detail` sentence
 * written for the user — callers surface it verbatim rather than replacing it.
 */
export const useCreateUserMessageMutation = () => {
  const invalidate = useInvalidateUserMessages();
  return useMutation({
    mutationFn: (data: UserMessageCreate) => userMessagesApi.create(data),
    onSuccess: invalidate,
  });
};

export const useUpdateUserMessageMutation = () => {
  const invalidate = useInvalidateUserMessages();
  return useMutation({
    mutationFn: ({ templateUuid, data }: { templateUuid: string; data: UserMessageUpdate }) =>
      userMessagesApi.update(templateUuid, data),
    onSuccess: invalidate,
  });
};

/** Deleting the user's template falls the type back to the system default. */
export const useDeleteUserMessageMutation = () => {
  const invalidate = useInvalidateUserMessages();
  return useMutation({
    mutationFn: (templateUuid: string) => userMessagesApi.remove(templateUuid),
    onSuccess: invalidate,
  });
};
