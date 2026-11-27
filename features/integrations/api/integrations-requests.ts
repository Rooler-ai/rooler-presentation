/**
 * Thin re-export layer over the generated integrations client.
 *
 * Kept as the ONE file the feature imports from `shared/api/generated` so
 * orval regenerations (which sometimes relocate the tag path) only need to be
 * fixed here, not across every hook/component.
 */
export {
  integrationsListIntegrationProviders,
  integrationsGetIntegrationProvider,
  integrationsListConnections,
  integrationsCreateInHouseConnection,
  integrationsGetConnection,
  integrationsUpdateConnection,
  integrationsDeleteConnection,
  integrationsTestConnection,
  integrationsReconnectConnection,
  integrationsCreateConnectSession,
} from "@/shared/api/generated/integrations/integrations";

export type {
  ConnectionAuth,
  ConnectionCapabilities,
  ConnectionListResponse,
  ConnectionRead,
  ConnectionUpdate,
  ConnectSessionRequest,
  ConnectSessionResponse,
  InHouseConnectionCreate,
  ProviderAuth,
  ProviderCapabilities,
  ProviderRead,
  ProviderDetailRead,
  IntegrationsListIntegrationProvidersParams,
  IntegrationsCreateInHouseConnectionParams,
  IntegrationsCreateConnectSessionParams,
} from "@/shared/api/generated/models";
