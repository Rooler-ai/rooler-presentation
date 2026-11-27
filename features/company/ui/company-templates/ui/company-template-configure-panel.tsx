"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useEffect, useMemo, useRef, useState } from "react";
import {} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { Label } from "@/shared/ui/components/label";
import { Spinner } from "@/shared/ui/components/spinner";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import type { CompanyTemplateRead } from "@/shared/api/generated/models";

import { resolveTemplateUi } from "@/entities/templates";

import { useUpdateCompanyTemplateMutation } from "@/features/company/hooks";
import { useTemplateCatalogItemQuery } from "@/entities/template-catalog";
import { TemplateScaledPreviewViewport } from "./template-scaled-preview-viewport";

export type CompanyTemplateConfigurePanelProps = {
  companyTemplate: CompanyTemplateRead;
  onDismiss: () => void;
};

export const CompanyTemplateConfigurePanel = ({
  companyTemplate,
  onDismiss,
}: CompanyTemplateConfigurePanelProps) => {
  const updateMutation = useUpdateCompanyTemplateMutation();
  const canUpdate = useCan(PERMISSIONS.COMPANY_TEMPLATE_UPDATE);

  const catalogQuery = useTemplateCatalogItemQuery(companyTemplate.template_uuid, {
    enabled: true,
  });

  const [settingsValues, setSettingsValues] = useState<Record<string, unknown>>({});
  const [highlightedParamKey, setHighlightedParamKey] = useState<string | null>(null);

  const catalogTemplate = catalogQuery.data ?? null;
  const registryItem = useMemo(
    () => (catalogTemplate ? resolveTemplateUi(catalogTemplate) : null),
    [catalogTemplate],
  );
  const isAwaitingFirstCatalog =
    catalogTemplate === null && (catalogQuery.isLoading || catalogQuery.isFetching);
  const catalogFailed =
    catalogTemplate === null &&
    !catalogQuery.isLoading &&
    !catalogQuery.isFetching &&
    catalogQuery.isError;

  const hasRegistryUi = Boolean(registryItem && catalogTemplate);
  const PreviewComponent = registryItem?.Preview ?? null;
  const SettingsFormComponent = registryItem?.SettingsForm ?? null;

  const hydratedRef = useRef<{ themeKey: string; valuesKey: string }>({
    themeKey: "",
    valuesKey: "",
  });

  useEffect(() => {
    const nextKey = companyTemplate.uuid;
    if (hydratedRef.current.themeKey === nextKey) return;
    hydratedRef.current.themeKey = nextKey;
  }, [companyTemplate.theme, companyTemplate.uuid]);

  useEffect(() => {
    if (!registryItem || !catalogTemplate) return;
    const nextKey = `${companyTemplate.uuid}:${catalogTemplate.uuid}`;
    if (hydratedRef.current.valuesKey === nextKey) return;
    hydratedRef.current.valuesKey = nextKey;
    setSettingsValues(
      registryItem.getDefaults({
        catalog: catalogTemplate,
        companyParams: companyTemplate.params ?? null,
      }),
    );
  }, [registryItem, catalogTemplate, companyTemplate.params, companyTemplate.uuid]);

  const handleSaveRegistry = async () => {
    if (!registryItem || !catalogTemplate) return;
    try {
      await updateMutation.mutateAsync({
        companyTemplateUuid: companyTemplate.uuid,
        data: {
          params: registryItem.valuesToParams(settingsValues),
        },
      });
      toast.success("Template updated.");
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const isSaving = updateMutation.isPending;

  const renderBody = () => {
    if (isAwaitingFirstCatalog) {
      return (
        <div className="flex items-center justify-center py-12">
          <Spinner className="size-6" aria-hidden />
        </div>
      );
    }

    if (catalogFailed || !catalogTemplate) {
      return (
        <p className="text-muted-foreground text-sm">
          Catalog template could not be loaded. Try again later, or pick another layout from the
          catalog for this document type.
        </p>
      );
    }

    if (!hasRegistryUi || !registryItem || !PreviewComponent || !SettingsFormComponent) {
      return (
        <p className="text-muted-foreground text-sm">
          No preview/settings UI is registered for this catalog template.
        </p>
      );
    }

    return (
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <div className="min-w-0 flex-1 space-y-2">
          <Label htmlFor="company-template-preview-region">Preview</Label>
          <TemplateScaledPreviewViewport
            key={catalogTemplate.uuid}
            scrollRegionId="company-template-preview-region"
            fitMode="width"
            viewportClassName="h-auto w-full overflow-visible rounded-lg bg-muted/30"
            outerClassName="border-0 bg-transparent p-0 shadow-none sm:p-0"
          >
            <PreviewComponent
              template={catalogTemplate}
              companyParams={registryItem.valuesToParams(settingsValues)}
              highlightedParamKey={highlightedParamKey}
            />
          </TemplateScaledPreviewViewport>
        </div>

        <aside
          className="border-border/80 w-full shrink-0 space-y-4 lg:sticky lg:top-4 lg:max-w-md lg:self-start lg:border-s lg:ps-8"
          aria-label="Template settings"
        >
          <div className="space-y-2">
            <Label>Settings</Label>
            <SettingsFormComponent
              values={settingsValues}
              onChange={setSettingsValues}
              disabled={isSaving}
              onPreviewHighlightParamKey={setHighlightedParamKey}
            />
          </div>

          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Button type="button" variant="outline" disabled={isSaving} onClick={onDismiss}>
              Close panel
            </Button>
            {canUpdate ? (
              <Button
                type="button"
                disabled={isSaving || !canSave}
                onClick={() => void handleSaveRegistry()}
              >
                {isSaving ? (
                  <>
                    <Spinner className="me-2 size-4" aria-hidden />
                    Saving…
                  </>
                ) : (
                  "Save settings"
                )}
              </Button>
            ) : null}
          </div>
        </aside>
      </div>
    );
  };

  const canSave = hasRegistryUi && !isAwaitingFirstCatalog && !catalogFailed;

  return (
    <Card className="border-none bg-card shadow-none">
      <CardHeader className="space-y-1 pb-3">
        <CardTitle className="text-base">Configure: {companyTemplate.template_name}</CardTitle>
        <CardDescription className="text-xs">
          Live preview and toggles; save updates params for this company binding only.
        </CardDescription>
      </CardHeader>
      <CardContent>{renderBody()}</CardContent>
    </Card>
  );
};
