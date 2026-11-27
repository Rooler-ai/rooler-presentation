"use client";

import { useMemo, useState } from "react";

import { logger } from "@/shared/lib";
import {
  buildCredentialsObject,
  buildFormDefaults,
  resolveIntegrationConfigSchema,
} from "@/shared/lib/integrations-config-schema";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { IntegrationFieldsForm } from "@/shared/ui/components/integration-fields-form";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import type { ConnectionRead } from "../api/integrations-requests";
import { useUpdateConnectionMutation } from "../hooks";
import { resolveIntegrationsError } from "../lib/errors";

interface UpdateCredentialsDialogProps {
  connection: ConnectionRead;
  onOpenChange: (open: boolean) => void;
}

/**
 * The `update_credentials` action: the connection's own `auth.credentials_schema`. `credentials` merges on the backend, so only the secrets
 * the user typed are sent — the rest keep their stored values.
 */
export function UpdateCredentialsDialog({
  connection,
  onOpenChange,
}: UpdateCredentialsDialogProps) {
  const mutation = useUpdateConnectionMutation();
  const schema = useMemo(
    () => ({
      // Nothing is required here: a blank secret keeps its stored value.
      credentials: resolveIntegrationConfigSchema(connection.auth).credentials.map((field) => ({
        ...field,
        required: false,
      })),
      config: [],
    }),
    [connection.auth],
  );
  const [values, setValues] = useState<Record<string, unknown>>(() =>
    buildFormDefaults(schema, null),
  );

  const credentials = buildCredentialsObject(schema, values);
  const hasInput = Object.keys(credentials).length > 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!hasInput) return;
    try {
      await mutation.mutateAsync({ uuid: connection.uuid, payload: { credentials } });
      showSuccessToast("Credentials updated");
      onOpenChange(false);
    } catch (error) {
      logger.captureException(error, { source: "integrations/update-credentials" });
      showErrorToast(resolveIntegrationsError(error, "Failed to update the credentials"));
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Update credentials</DialogTitle>
          <DialogDescription>
            Fill in only what changed — anything left blank keeps its saved value.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {schema.credentials.length > 0 ? (
            <IntegrationFieldsForm
              schema={schema}
              values={values}
              onChange={setValues}
              disabled={mutation.isPending}
              idPrefix={`credentials-${connection.uuid}`}
            />
          ) : (
            <p className="text-sm text-label-secondary">
              {connection.provider_display_name} has no credentials to update.
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || !hasInput}>
              {mutation.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
