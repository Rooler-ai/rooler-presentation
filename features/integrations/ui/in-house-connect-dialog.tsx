"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/shared/ui/components/button";
import { useCan } from "@/shared/rbac";
import { companyUuidSchema, useTargetCompanyUuid } from "@/shared/tenancy";
import { CompanyField, setCompanyChoiceError } from "@/shared/ui";
import { integrationPermissionFor } from "../lib/scope-permissions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Form } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import {
  buildConfigObject,
  buildCredentialsObject,
  buildFormDefaults,
  resolveIntegrationConfigSchema,
  validateForm,
} from "@/shared/lib/integrations-config-schema";
import { IntegrationFieldsForm } from "@/shared/ui/components/integration-fields-form";

import type { ProviderRead } from "../api/integrations-requests";
import { useCreateInHouseConnectionMutation } from "../hooks";
import { resolveIntegrationsError } from "../lib/errors";
import { companyPickRequired, resolveScope } from "../lib/scope";
import type { OwnerScope } from "../model/types";

interface InHouseConnectDialogProps {
  provider: ProviderRead | null;
  scope: OwnerScope;
  onOpenChange: (open: boolean) => void;
}

/**
 * Only the company is a form value here: the provider's own fields come from a
 * runtime schema (`IntegrationFieldsForm`) and are validated by it.
 */
const companyFormSchema = (required: boolean) =>
  z.object({ company_uuid: companyUuidSchema(required) });
type CompanyFormValues = z.infer<ReturnType<typeof companyFormSchema>>;

export function InHouseConnectDialog({ provider, scope, onOpenChange }: InHouseConnectDialogProps) {
  // Which family gates the connect follows the scope this dialog would
  // create into (provider availability may pin it), not the page's scope.
  const effectiveScope = provider ? resolveScope(provider, scope) : scope;
  const canConnect = useCan(integrationPermissionFor(effectiveScope, "create"));
  const [label, setLabel] = useState("");
  const [values, setValues] = useState<Record<string, unknown>>({});
  const mutation = useCreateInHouseConnectionMutation();

  // A company connection under several selected companies must name its
  // company; under one the field stays hidden and the backend defaults to it.
  // The same resolver as the hosted connect (`?target_company=` honoured), so
  // the two paths agree on whether the question is asked.
  const targetCompanyUuid = useTargetCompanyUuid();
  const needsCompany = companyPickRequired(effectiveScope, targetCompanyUuid);
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema(needsCompany)),
    defaultValues: { company_uuid: "" },
  });

  // `auth.connect.method` already said this is a form; two empty lists just mean
  // there is nothing to fill in. `settings` is left out of the create — the
  // connection starts on the provider's `default_settings`.
  const schema = useMemo(
    () => (provider ? resolveIntegrationConfigSchema(provider.auth) : null),
    [provider],
  );

  // Reseed defaults each time the dialog opens for a new provider.
  useEffect(() => {
    if (!provider || !schema) {
      setValues({});
      return;
    }
    setValues(buildFormDefaults(schema, null));
    setLabel("");
    form.reset({ company_uuid: "" });
  }, [provider, schema, form]);

  if (!provider) return null;

  const formId = `in-house-form-${provider.key}`;

  const handleSubmit = async ({ company_uuid }: CompanyFormValues) => {
    if (!schema) return;
    const err = validateForm(schema, values, "create");
    if (err) {
      showErrorToast(err);
      return;
    }

    try {
      await mutation.mutateAsync({
        scope: effectiveScope,
        companyUuid: company_uuid,
        payload: {
          provider_key: provider.key,
          credentials: buildCredentialsObject(schema, values),
          config: buildConfigObject(schema, values),
          label: label.trim() || null,
        },
      });
      toast.success(`Connected to ${provider.display_name}`);
      onOpenChange(false);
    } catch (error) {
      // "Needs exactly one company" lands on the company field — it is where
      // the user fixes it; everything else is a toast.
      if (setCompanyChoiceError(error, form.setError)) return;
      showErrorToast(
        resolveIntegrationsError(error, `Failed to connect to ${provider.display_name}`),
      );
    }
  };

  const fieldCount = schema ? schema.credentials.length + schema.config.length : 0;
  const hasFields = fieldCount > 0;
  // Roomy 2-column layout once providers bring more than a couple of inputs
  // (SFTP/FTP/Geotab/…). Single-field providers keep the tighter dialog.
  const wide = fieldCount >= 3;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className={wide ? "sm:max-w-2xl" : "sm:max-w-md"}>
        <DialogHeader>
          <DialogTitle>Connect {provider.display_name}</DialogTitle>
          <DialogDescription>
            Credentials are stored encrypted. You can rename or remove this connection later.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            id={formId}
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-4"
            noValidate
          >
            {/* First field; renders nothing unless this is a company connection
                under several selected companies. */}
            {effectiveScope === "company" ? <CompanyField disabled={mutation.isPending} /> : null}

            <div className="space-y-2">
              <Label htmlFor="conn-label">Label (optional)</Label>
              <Input
                id="conn-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={`${provider.display_name} — Ops`}
                disabled={mutation.isPending}
              />
            </div>

            {hasFields && schema ? (
              <IntegrationFieldsForm
                schema={schema}
                values={values}
                onChange={setValues}
                disabled={mutation.isPending}
                idPrefix={`in-house-${provider.key}`}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Nothing to fill in — Connect runs a live check and saves the connection if it
                passes.
              </p>
            )}
          </form>
        </Form>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          {canConnect ? (
            <Button type="submit" form={formId} disabled={mutation.isPending}>
              {mutation.isPending ? "Connecting…" : "Connect"}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
