"use client";

import { useEffect, useMemo, useState } from "react";
import { FileText, LayoutGrid } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { Spinner } from "@/shared/ui/components/spinner";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useCompanyTemplatesQuery } from "../../hooks/use-company-templates-query";
import {
  CompanyTemplateConfigurePanel,
  TemplateCatalogPickerDialog,
} from "@/features/company/ui/company-templates";

export const CompanyTemplatesSection = () => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedBindingUuid, setSelectedBindingUuid] = useState<string | null>(null);

  const companyTemplatesQuery = useCompanyTemplatesQuery({});
  // The catalog both attaches (create) and swaps (update) bindings — either right opens it.
  const canCreate = useCan(PERMISSIONS.COMPANY_TEMPLATE_CREATE);
  const canUpdate = useCan(PERMISSIONS.COMPANY_TEMPLATE_UPDATE);
  const canBrowse = canCreate || canUpdate;

  const rows = useMemo(
    () => companyTemplatesQuery.data?.company_templates ?? [],
    [companyTemplatesQuery.data],
  );

  const attachedCatalogUuids = useMemo(() => new Set(rows.map((r) => r.template_uuid)), [rows]);

  useEffect(() => {
    if (!selectedBindingUuid) return;
    const exists = rows.some((r) => r.uuid === selectedBindingUuid);
    if (!exists) setSelectedBindingUuid(null);
  }, [selectedBindingUuid, rows]);

  const isLoading = companyTemplatesQuery.isLoading || companyTemplatesQuery.isFetching;

  const handleSelectConfigure = (uuid: string) => {
    setSelectedBindingUuid((prev) => (prev === uuid ? null : uuid));
  };

  return (
    <>
      <Card className="rounded-2xl">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-lg">Document templates</CardTitle>
            <CardDescription>
              Browse the catalog to attach a layout or swap it for another of the same type. Expand
              a row to preview and save settings.
            </CardDescription>
          </div>
          {canBrowse ? (
            <Button type="button" className="sm:shrink-0" onClick={() => setPickerOpen(true)}>
              <LayoutGrid className="me-2 size-4" aria-hidden="true" />
              Browse catalog
            </Button>
          ) : null}
        </CardHeader>

        <CardContent className="space-y-6">
          <div>
            <p className="text-muted-foreground mb-3 text-sm">Attached templates</p>

            {isLoading ? (
              <div className="flex items-center justify-center py-10">
                <Spinner className="size-5" aria-hidden />
              </div>
            ) : rows.length === 0 ? (
              <Empty className="min-h-[220px]">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <FileText className="size-5" aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>No templates attached</EmptyTitle>
                  <EmptyDescription>
                    Open the catalog and attach a template, or swap an existing type from the
                    catalog.
                  </EmptyDescription>
                </EmptyHeader>
                {canBrowse ? (
                  <EmptyContent>
                    <Button type="button" onClick={() => setPickerOpen(true)}>
                      <LayoutGrid className="me-2 size-4" aria-hidden="true" />
                      Browse catalog
                    </Button>
                  </EmptyContent>
                ) : null}
              </Empty>
            ) : (
              <div className="divide-y rounded-xl border">
                {rows.map((row) => {
                  const isSelected = row.uuid === selectedBindingUuid;
                  return (
                    <div key={row.uuid} className="flex flex-col">
                      <div
                        className={cn(
                          "flex flex-col gap-2 p-4 transition-colors sm:flex-row sm:items-center sm:justify-between",
                          isSelected && "bg-muted/40",
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate font-medium">{row.template_name}</p>
                            <Badge variant="outline">{row.template_category}</Badge>
                            <Badge variant="secondary" className="font-mono text-xs">
                              {row.template_type}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground mt-1 text-sm">
                            Theme: {row.theme ?? "—"} • Params: {row.params ? "configured" : "—"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 sm:shrink-0 sm:justify-end">
                          <Button
                            type="button"
                            variant={isSelected ? "secondary" : "outline"}
                            aria-expanded={isSelected}
                            aria-controls={`company-template-configure-${row.uuid}`}
                            onClick={() => handleSelectConfigure(row.uuid)}
                          >
                            {isSelected ? "Hide settings" : "Configure"}
                          </Button>
                        </div>
                      </div>
                      {isSelected ? (
                        <div
                          id={`company-template-configure-${row.uuid}`}
                          key={row.uuid}
                          className="animate-in fade-in slide-in-from-top-2 fill-mode-both duration-300 border-t border-border/60 bg-muted/20 px-3 pb-4 pt-3 sm:px-4"
                        >
                          <CompanyTemplateConfigurePanel
                            companyTemplate={row}
                            onDismiss={() => setSelectedBindingUuid(null)}
                          />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <TemplateCatalogPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        attachedCatalogUuids={attachedCatalogUuids}
        companyTemplates={rows}
      />
    </>
  );
};
