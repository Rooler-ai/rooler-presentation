import { integrationsListConnections } from "@/shared/api/generated/integrations/integrations";
import type { IntegrationsListConnectionsParams } from "@/shared/api/generated/models";

export const connectionsApi = {
  list: (params?: IntegrationsListConnectionsParams) => integrationsListConnections(params),
};
