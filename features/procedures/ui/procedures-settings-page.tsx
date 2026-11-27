"use client";

import { useMemo, useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, ReportingBoundary, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconChevronDown, IconEdit02, IconPlus, IconTrash01 } from "@/shared/ui/icons";
import { SettingRow, SettingsPageHeader, SettingsSection } from "@/shared/ui/settings-page";

import {
  useDeleteProcedureCategoryMutation,
  useProcedureCategoriesQuery,
} from "../hooks/use-procedure-categories";
import { useAllProceduresQuery, useDeleteProcedureMutation } from "../hooks/use-procedures";
import type { ProcedureCategoryRead, ProcedureRead } from "../model/types";
import { CategoryFormDialog } from "./category-form-dialog";
import { ProcedureFormDialog } from "./procedure-form-dialog";

/** The bordered 32px icon button of the settings cards. */
const iconButtonClass =
  "size-8 shrink-0 rounded-lg border border-line bg-surface p-0 text-label hover:text-primary [&_svg]:size-4";

/** The outline "+ Add …" button of a settings section header. */
const addButtonClass =
  "h-9 gap-1.5 rounded-xl border-line bg-surface px-4 text-primary [&_svg]:size-4";

/** Grey chip beside a name (code, "Inactive"). */
const Chip = ({ children, mono }: { children: ReactNode; mono?: boolean }) => (
  <span
    className={cn(
      "inline-flex h-6 items-center rounded-[14px] bg-surface-secondary px-2 text-xs leading-[18px] font-medium text-label-tertiary",
      mono && "font-mono",
    )}
  >
    {children}
  </span>
);

function CatalogSection() {
  const canCreate = useCan(PERMISSIONS.PROCEDURE_CREATE);
  const canUpdate = useCan(PERMISSIONS.PROCEDURE_UPDATE);
  const canDelete = useCan(PERMISSIONS.PROCEDURE_DELETE);

  const categoriesQuery = useProcedureCategoriesQuery();
  const proceduresQuery = useAllProceduresQuery();

  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const procedures = useMemo(() => proceduresQuery.data ?? [], [proceduresQuery.data]);

  const proceduresByCategory = useMemo(() => {
    const map = new Map<string, ProcedureRead[]>();
    for (const p of procedures) {
      const key = p.category?.uuid;
      if (!key) continue;
      const list = map.get(key);
      if (list) list.push(p);
      else map.set(key, [p]);
    }
    return map;
  }, [procedures]);

  const [expandedUuid, setExpandedUuid] = useState<string | null>(null);

  // Dialog state
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ProcedureCategoryRead | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<ProcedureCategoryRead | null>(null);

  const [procedureFormOpen, setProcedureFormOpen] = useState(false);
  const [procedureFormCategory, setProcedureFormCategory] = useState<string | null>(null);
  const [editingProcedure, setEditingProcedure] = useState<ProcedureRead | null>(null);
  const [deletingProcedure, setDeletingProcedure] = useState<ProcedureRead | null>(null);

  const deleteCategory = useDeleteProcedureCategoryMutation();
  const deleteProcedure = useDeleteProcedureMutation();

  const openCreateCategory = () => {
    setEditingCategory(null);
    setCategoryFormOpen(true);
  };
  const openEditCategory = (category: ProcedureCategoryRead) => {
    setEditingCategory(category);
    setCategoryFormOpen(true);
  };
  const openCreateProcedure = (categoryUuid: string) => {
    setProcedureFormCategory(categoryUuid);
    setEditingProcedure(null);
    setProcedureFormOpen(true);
  };
  const openEditProcedure = (procedure: ProcedureRead) => {
    setProcedureFormCategory(procedure.category?.uuid ?? null);
    setEditingProcedure(procedure);
    setProcedureFormOpen(true);
  };

  const confirmDeleteCategory = async () => {
    if (!deletingCategory) return;
    try {
      await deleteCategory.mutateAsync(deletingCategory.uuid);
      showSuccessToast("Category deleted.");
    } catch (error) {
      // The delete hooks carry no onError — without this a failure closed the
      // confirm with the row still there and nothing said.
      showApiErrorToast(error, "Could not delete the category.");
    } finally {
      setDeletingCategory(null);
    }
  };
  const confirmDeleteProcedure = async () => {
    if (!deletingProcedure) return;
    try {
      await deleteProcedure.mutateAsync(deletingProcedure.uuid);
      showSuccessToast("Procedure deleted.");
    } catch (error) {
      showApiErrorToast(error, "Could not delete the procedure.");
    } finally {
      setDeletingProcedure(null);
    }
  };

  const isLoading = categoriesQuery.isLoading || proceduresQuery.isLoading;
  const isError = categoriesQuery.isError || proceduresQuery.isError;

  return (
    <SettingsSection
      id="procedure-categories"
      title="Categories"
      description="Categories group the procedures that can be picked on a work order. Expand a category to manage its procedures."
      action={
        canCreate ? (
          <Button
            type="button"
            variant="outline"
            className={addButtonClass}
            onClick={openCreateCategory}
          >
            <IconPlus aria-hidden />
            Add category
          </Button>
        ) : null
      }
    >
      {isLoading ? (
        <div className="flex flex-col gap-2 p-3" aria-busy>
          <Skeleton className="h-9 rounded-xl" />
          <Skeleton className="h-9 rounded-xl" />
          <Skeleton className="h-9 rounded-xl" />
        </div>
      ) : isError ? (
        <div className="p-3">
          <CompactErrorFallback
            message="Couldn't load the procedures."
            onRetry={() => {
              if (categoriesQuery.isError) void categoriesQuery.refetch();
              if (proceduresQuery.isError) void proceduresQuery.refetch();
            }}
          />
        </div>
      ) : categories.length === 0 ? (
        <p className="px-3 py-2.5 text-sm leading-5 text-label-secondary">
          No categories yet.{canCreate ? " Add the first one with Add category." : null}
        </p>
      ) : (
        categories.map((category) => {
          const rows = proceduresByCategory.get(category.uuid) ?? [];
          const expanded = category.uuid === expandedUuid;
          const panelId = `procedure-category-${category.uuid}`;
          return (
            <SettingRow
              key={category.uuid}
              label={category.name}
              description={`${rows.length} ${rows.length === 1 ? "procedure" : "procedures"}`}
              badge={
                <>
                  {category.code ? <Chip mono>{category.code}</Chip> : null}
                  {!category.is_active ? <Chip>Inactive</Chip> : null}
                </>
              }
              control={
                <>
                  {canUpdate ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className={iconButtonClass}
                      aria-label={`Edit ${category.name}`}
                      onClick={() => openEditCategory(category)}
                    >
                      <IconEdit02 aria-hidden />
                    </Button>
                  ) : null}
                  {canDelete ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className={`${iconButtonClass} hover:text-accent-red`}
                      aria-label={`Delete ${category.name}`}
                      onClick={() => setDeletingCategory(category)}
                    >
                      <IconTrash01 aria-hidden />
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    className={iconButtonClass}
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    aria-label={`Toggle ${category.name}`}
                    onClick={() =>
                      setExpandedUuid((prev) => (prev === category.uuid ? null : category.uuid))
                    }
                  >
                    <IconChevronDown
                      aria-hidden
                      className={cn("transition-transform", expanded ? "rotate-180" : "rotate-0")}
                    />
                  </Button>
                </>
              }
            >
              {/* Expanded procedures panel — grid-rows trick animates open AND close */}
              <div
                className={cn(
                  "-mt-2.5 grid transition-all duration-300 ease-out",
                  expanded ? "mt-0 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                )}
              >
                <div className="overflow-hidden">
                  <div
                    id={panelId}
                    className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface"
                  >
                    <div className="flex items-center justify-between gap-3 bg-surface-secondary px-3 py-2">
                      <p className="text-sm leading-5 font-medium text-label-secondary">
                        Procedures
                      </p>
                      {canCreate ? (
                        <Button
                          type="button"
                          variant="outline"
                          className="h-8 gap-1.5 rounded-lg border-line bg-surface px-3 text-primary [&_svg]:size-4"
                          onClick={() => openCreateProcedure(category.uuid)}
                        >
                          <IconPlus aria-hidden />
                          Add procedure
                        </Button>
                      ) : null}
                    </div>
                    {rows.length === 0 ? (
                      <p className="border-t border-line px-3 py-2.5 text-sm leading-5 text-label-secondary">
                        No procedures in this category yet.
                      </p>
                    ) : (
                      <div className="flex flex-col divide-y divide-line border-t border-line">
                        {rows.map((procedure) => (
                          <SettingRow
                            key={procedure.uuid}
                            label={procedure.name}
                            description={procedure.description || undefined}
                            badge={
                              <>
                                {procedure.code ? <Chip mono>{procedure.code}</Chip> : null}
                                {!procedure.is_active ? <Chip>Inactive</Chip> : null}
                              </>
                            }
                            control={
                              canUpdate || canDelete ? (
                                <>
                                  {canUpdate ? (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      className={iconButtonClass}
                                      aria-label={`Edit ${procedure.name}`}
                                      onClick={() => openEditProcedure(procedure)}
                                    >
                                      <IconEdit02 aria-hidden />
                                    </Button>
                                  ) : null}
                                  {canDelete ? (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      className={`${iconButtonClass} hover:text-accent-red`}
                                      aria-label={`Delete ${procedure.name}`}
                                      onClick={() => setDeletingProcedure(procedure)}
                                    >
                                      <IconTrash01 aria-hidden />
                                    </Button>
                                  ) : null}
                                </>
                              ) : null
                            }
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </SettingRow>
          );
        })
      )}

      {/* Form dialogs */}
      <CategoryFormDialog
        open={categoryFormOpen}
        onOpenChange={setCategoryFormOpen}
        category={editingCategory}
      />
      {procedureFormCategory && (
        <ProcedureFormDialog
          open={procedureFormOpen}
          onOpenChange={setProcedureFormOpen}
          categoryUuid={procedureFormCategory}
          procedure={editingProcedure}
        />
      )}

      {/* Delete confirmations */}
      <ConfirmDialog
        open={Boolean(deletingCategory)}
        onOpenChange={(open) => !open && setDeletingCategory(null)}
        title={<>Delete “{deletingCategory?.name}”?</>}
        description="Deleting a category removes it from the catalog. Procedures under it may be affected. This can't be undone."
        isPending={deleteCategory.isPending}
        onConfirm={() => void confirmDeleteCategory()}
      />

      <ConfirmDialog
        open={Boolean(deletingProcedure)}
        onOpenChange={(open) => !open && setDeletingProcedure(null)}
        title={<>Delete “{deletingProcedure?.name}”?</>}
        description="This procedure will be removed from the catalog. This can't be undone."
        isPending={deleteProcedure.isPending}
        onConfirm={() => void confirmDeleteProcedure()}
      />
    </SettingsSection>
  );
}

/**
 * Administration › Procedures — the catalog of categories and the procedures under
 * them that can be picked on a work order. One `SettingsSection` with a row per
 * category; a category expands (one at a time) into its procedures.
 */
export function ProceduresSettingsPage() {
  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-4">
      <SettingsPageHeader
        title="Procedures"
        description="The procedures catalog used on work orders."
      />
      <ReportingBoundary name="procedures-catalog" variant="compact">
        <CatalogSection />
      </ReportingBoundary>
    </div>
  );
}
