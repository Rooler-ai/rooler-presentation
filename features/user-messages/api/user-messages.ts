/**
 * Thin wrappers around the orval-generated user-message (personal template)
 * endpoints. No UI, no toasts — hooks own cache + feedback.
 *
 * "User message" is the backend's name; the product calls them templates, and
 * the path param is even `templateUuid`. The FE keeps the API name at this
 * layer and the product name in the UI.
 */
import {
  userMessagesCreateNewUserMessage,
  userMessagesDeleteExistingUserMessage,
  userMessagesGetAvailableTemplateVariables,
  userMessagesGetUserMessage,
  userMessagesListUserMessages,
  userMessagesUpdateExistingUserMessage,
} from "@/shared/api/generated/user-messages/user-messages";
import type {
  UserMessageCreate,
  UserMessageUpdate,
  UserMessagesListUserMessagesParams,
} from "@/shared/api/generated/models";

export const userMessagesApi = {
  list: (params: UserMessagesListUserMessagesParams = {}) => userMessagesListUserMessages(params),
  get: (templateUuid: string) => userMessagesGetUserMessage(templateUuid),
  create: (data: UserMessageCreate) => userMessagesCreateNewUserMessage(data),
  update: (templateUuid: string, data: UserMessageUpdate) =>
    userMessagesUpdateExistingUserMessage(templateUuid, data),
  remove: (templateUuid: string) => userMessagesDeleteExistingUserMessage(templateUuid),
  /** Whitelisted variables + Jinja2 filters the editor offers. */
  variables: () => userMessagesGetAvailableTemplateVariables(),
};
