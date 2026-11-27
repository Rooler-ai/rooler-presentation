"use client";

import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Spinner } from "@/shared/ui/components/spinner";

import type { TemplateRead } from "@/shared/api/generated/models";

import type { UnknownTemplateRegistryItem } from "@/entities/templates";

import type { CompanyTemplateAttachFormValues } from "../../lib/company-template-form.schema";

export type TemplateSelectedSettingsPanelProps = {
  selectedCatalogItem: TemplateRead | null;
  registryItem: UnknownTemplateRegistryItem | null;
  settingsValues: Record<string, unknown>;
  onSettingsChange: React.Dispatch<React.SetStateAction<Record<string, unknown>>>;
  form: UseFormReturn<CompanyTemplateAttachFormValues>;
  onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
  onClear: () => void;
  isSubmitting: boolean;
};

export const TemplateSelectedSettingsPanel = ({
  selectedCatalogItem,
  registryItem,
  settingsValues,
  onSettingsChange,
  form,
  onSubmit,
  onClear,
  isSubmitting,
}: TemplateSelectedSettingsPanelProps) => {
  const [highlightedParamKey, setHighlightedParamKey] = useState<string | null>(null);
  const PreviewComponent = registryItem?.Preview ?? null;
  const SettingsFormComponent = registryItem?.SettingsForm ?? null;

  return (
    <Card className="rounded-xl">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Company settings</CardTitle>
        <CardDescription>
          {selectedCatalogItem ? (
            <>
              Selected: <span className="font-medium">{selectedCatalogItem.name}</span>
            </>
          ) : (
            "Select a catalog template to configure and attach."
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
            <FormField
              control={form.control}
              name="theme"
              render={({ field }) => (
                <FormItem>
                  <Label htmlFor="company-template-theme">Theme</Label>
                  <FormControl>
                    <Input
                      {...field}
                      id="company-template-theme"
                      placeholder="Optional string theme override"
                      autoComplete="off"
                      disabled={!selectedCatalogItem || isSubmitting}
                      maxLength={255}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {selectedCatalogItem && registryItem && PreviewComponent && SettingsFormComponent ? (
              <>
                <div className="space-y-2">
                  <Label>Preview</Label>
                  <PreviewComponent
                    template={selectedCatalogItem}
                    companyParams={registryItem.valuesToParams(settingsValues)}
                    highlightedParamKey={highlightedParamKey}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Settings</Label>
                  <SettingsFormComponent
                    values={settingsValues}
                    onChange={onSettingsChange}
                    disabled={isSubmitting}
                    onPreviewHighlightParamKey={setHighlightedParamKey}
                  />
                </div>
              </>
            ) : selectedCatalogItem ? (
              <div className="rounded-lg border p-3">
                <p className="text-sm font-medium">Settings UI not ready</p>
                <p className="text-muted-foreground mt-1 text-sm">
                  For this template we don’t have a SettingsForm/Preview yet.
                </p>
              </div>
            ) : null}

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" disabled={isSubmitting || !selectedCatalogItem} onClick={onClear}>
                Clear
              </Button>
              <Button type="submit" disabled={isSubmitting || !selectedCatalogItem}>
                {isSubmitting ? (
                  <>
                    <Spinner className="me-2 size-4" aria-hidden />
                    Attaching…
                  </>
                ) : (
                  <>
                    <Plus className="me-2 size-4" aria-hidden="true" />
                    Attach
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};
