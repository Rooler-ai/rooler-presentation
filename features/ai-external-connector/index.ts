/**
 * The ChatGPT / Claude connector (`/ai/external/*`, docs/guides/ai/external-connector-frontend-spec.md):
 * the organization's admin page (Administration › AI › External assistants) and
 * the member card (Account settings › AI).
 */
export { ExternalAssistantsSettingsPage } from "./ui/external-assistants-settings-page";
export { ExternalConnectorCard } from "./ui/external-connector-card";
export { externalConnectorKeys } from "./api/query-keys";
export {
  useExternalConnectorStatus,
  useExternalSettings,
  useUpdateExternalSettings,
} from "./hooks/use-external-settings";
