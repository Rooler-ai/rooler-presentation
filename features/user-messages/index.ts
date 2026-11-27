/**
 * Personal message templates — `/api/v1/core/user-messages`, surfaced at
 * Account settings → Templates.
 *
 * **Personal, not company-wide.** Each template belongs to the signed-in user;
 * the backend allows one per user per `message_type` and only lets the owner
 * edit it. Templates with no owner are system defaults, shown read-only as the
 * thing that renders until the user writes their own.
 *
 * Content is Jinja2 against a server-enforced variable whitelist — see
 * `lib/template-variables.ts`. The `dispatch` template is what
 * `GET /trips/{uuid}/dispatch/preview` renders.
 *
 * Import from `@features/user-messages` only; avoid deep imports.
 */
export { UserMessagesSettings } from "./ui";
export {
  useUserMessagesQuery,
  useTemplateVariablesQuery,
  useCreateUserMessageMutation,
  useUpdateUserMessageMutation,
  useDeleteUserMessageMutation,
} from "./hooks";
export {
  KNOWN_MESSAGE_TYPES,
  findKnownMessageType,
  messageTypeLabel,
  isSystemMessage,
  type KnownMessageType,
} from "./model/message-types";
export { buildTemplateRows, type TemplateRow } from "./model/template-row";
export { userMessageKeys } from "./api/query-keys";
