"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import { ConfirmDialog } from "@/shared/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Spinner } from "@/shared/ui/components/spinner";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import type {
  CompanyTemplateRead,
  TemplateCategory,
  TemplateRead,
} from "@/shared/api/generated/models";

import { resolveTemplateUi } from "@/entities/templates";

import {
  useCreateCompanyTemplateMutation,
  useUpdateCompanyTemplateMutation,
} from "@/features/company/hooks/use-company-templates-mutations";
import { useTemplateCatalogQuery } from "@/entities/template-catalog";
import { TemplateCatalogGallery } from "./template-catalog-gallery";

const categoryToParams = (category: TemplateCategory | "all") => {
  if (category === "all") return {};
  return { category };
};

export type TemplateCatalogPickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  attachedCatalogUuids: ReadonlySet<string>;
  companyTemplates: readonly CompanyTemplateRead[];
};

export const TemplateCatalogPickerDialog = ({
  open,
  onOpenChange,
  attachedCatalogUuids,
  companyTemplates,
}: TemplateCatalogPickerDialogProps) => {
  const [category, setCategory] = useState<TemplateCategory | "all">("all");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [selectedCatalogUuid, setSelectedCatalogUuid] = useState<string | null>(null);
  const [isConfirmSwapOpen, setIsConfirmSwapOpen] = useState(false);

  const createMutation = useCreateCompanyTemplateMutation();
  const updateMutation = useUpdateCompanyTemplateMutation();
  const canCreate = useCan(PERMISSIONS.COMPANY_TEMPLATE_CREATE);
  const canUpdate = useCan(PERMISSIONS.COMPANY_TEMPLATE_UPDATE);

  const catalogQuery = useTemplateCatalogQuery({
    ...categoryToParams(category),
    search: catalogSearch.trim() ? catalogSearch.trim() : undefined,
  });

  const catalog = useMemo(() => catalogQuery.data?.items ?? [], [catalogQuery.data]);

  /** Catalog entries without registry Preview/Settings are not attachable from this UI — hide them. */
  const templatesWithRegistryUi = useMemo(
    () => catalog.filter((t: TemplateRead) => resolveTemplateUi(t) !== null),
    [catalog],
  );

  const bindingByType = useMemo(() => {
    const m = new Map<string, CompanyTemplateRead>();
    for (const row of companyTemplates) {
      if (!m.has(row.template_type)) m.set(row.template_type, row);
    }
    return m;
  }, [companyTemplates]);

  const selectedCatalogTemplate = useMemo(
    () => templatesWithRegistryUi.find((t: TemplateRead) => t.uuid === selectedCatalogUuid) ?? null,
    [templatesWithRegistryUi, selectedCatalogUuid],
  );

  const existingBindingForSelection = selectedCatalogTemplate
    ? bindingByType.get(selectedCatalogTemplate.type)
    : undefined;

  const isNoOpSwap = Boolean(
    selectedCatalogTemplate &&
      existingBindingForSelection &&
      existingBindingForSelection.template_uuid === selectedCatalogTemplate.uuid,
  );

  const isCatalogLoading = catalogQuery.isLoading || catalogQuery.isFetching;
  const isBusy = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (!open) {
      setCategory("all");
      setCatalogSearch("");
      setSelectedCatalogUuid(null);
    }
  }, [open]);

  useEffect(() => {
    const allowed = new Set(templatesWithRegistryUi.map((t: TemplateRead) => t.uuid));
    setSelectedCatalogUuid((prev) => (prev && !allowed.has(prev) ? null : prev));
  }, [templatesWithRegistryUi]);

  const handleSelectCatalogUuid = (uuid: string) => {
    setSelectedCatalogUuid((prev) => (prev === uuid ? null : uuid));
  };

  const handleClearSelection = () => {
    setSelectedCatalogUuid(null);
  };

  const handleApplyCatalogSelection = async () => {
    if (!selectedCatalogTemplate) return;
    const registryItem = resolveTemplateUi(selectedCatalogTemplate);
    if (!registryItem) return;

    const defaults = registryItem.getDefaults({
      catalog: selectedCatalogTemplate,
      companyParams: null,
    });
    const params = registryItem.valuesToParams(defaults);

    try {
      if (existingBindingForSelection) {
        await updateMutation.mutateAsync({
          companyTemplateUuid: existingBindingForSelection.uuid,
          data: {
            template_uuid: selectedCatalogTemplate.uuid,
            theme: null,
            params,
          },
        });
        toast.success("Template swapped.");
      } else {
        await createMutation.mutateAsync({
          template_uuid: selectedCatalogTemplate.uuid,
          theme: null,
          params,
        });
        toast.success("Template attached.");
      }
      setSelectedCatalogUuid(null);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handlePrimaryAction = () => {
    if (!selectedCatalogTemplate) return;
    if (isBusy || isNoOpSwap || !canApply) return;
    if (existingBindingForSelection) {
      setIsConfirmSwapOpen(true);
      return;
    }
    void handleApplyCatalogSelection();
  };

  const handleConfirmSwap = () => {
    setIsConfirmSwapOpen(false);
    void handleApplyCatalogSelection();
  };

  // Swap = update of the existing binding, attach = create.
  const canApply = existingBindingForSelection ? canUpdate : canCreate;
  const primaryDisabled = !selectedCatalogTemplate || isBusy || isNoOpSwap || !canApply;

  const primaryLabel = existingBindingForSelection ? "Swap template" : "Attach to company";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[92vh] max-h-[92vh] w-[98vw] max-w-[98vw] flex-col gap-0 overflow-hidden p-0 sm:h-[92vh] sm:max-h-[92vh] sm:w-[98vw] sm:max-w-[98vw]">
        <DialogHeader className="shrink-0 border-b px-6 py-4 text-left">
          <DialogTitle>Template catalog</DialogTitle>
          <DialogDescription>
            One binding per document type. Choosing another layout of the same type updates the
            existing company binding.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <TemplateCatalogGallery
            catalogSearch={catalogSearch}
            onCatalogSearchChange={setCatalogSearch}
            category={category}
            onCategoryChange={setCategory}
            templates={templatesWithRegistryUi}
            isCatalogLoading={isCatalogLoading}
            attachedCatalogUuids={attachedCatalogUuids}
            scrollAreaClassName="h-[min(64vh,680px)]"
            selectedCatalogUuid={selectedCatalogUuid}
            onSelectCatalogUuid={handleSelectCatalogUuid}
            disabled={isBusy}
          />
        </div>

        <DialogFooter className="shrink-0 border-t px-6 py-4 sm:justify-end sm:gap-2">
          {selectedCatalogUuid !== null ? (
            <div className="mx-auto flex justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                aria-label="Clear selected catalog template"
                onClick={handleClearSelection}
              >
                Clear selection
              </Button>
              <Button
                type="button"
                disabled={primaryDisabled}
                aria-label={
                  existingBindingForSelection
                    ? "Заменить текущий шаблон этого типа на выбранный из каталога"
                    : "Подключить выбранный шаблон к компании"
                }
                onClick={handlePrimaryAction}
              >
                {isBusy ? (
                  <>
                    <Spinner className="me-2 size-4" aria-hidden />
                    Applying…
                  </>
                ) : existingBindingForSelection ? (
                  <>
                    <ArrowLeftRight className="me-2 size-4" aria-hidden="true" />
                    {primaryLabel}
                  </>
                ) : (
                  <>
                    <Plus className="me-2 size-4" aria-hidden="true" />
                    {primaryLabel}
                  </>
                )}
              </Button>
            </div>
          ) : null}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>

      <ConfirmDialog
        open={isConfirmSwapOpen}
        onOpenChange={setIsConfirmSwapOpen}
        title="Swap template?"
        description={
          <>
            This will replace your current{" "}
            <span className="font-medium">{existingBindingForSelection?.template_type}</span>{" "}
            template:
            <span className="font-medium">
              {" "}
              {existingBindingForSelection?.template_name}
            </span> → <span className="font-medium">{selectedCatalogTemplate?.name}</span>.
          </>
        }
        confirmLabel={
          <>
            <ArrowLeftRight className="me-2 size-4" aria-hidden="true" />
            Swap
          </>
        }
        variant="default"
        onConfirm={handleConfirmSwap}
      />
    </Dialog>
  );
};
