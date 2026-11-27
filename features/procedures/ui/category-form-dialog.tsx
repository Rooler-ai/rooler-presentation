"use client";

import { useEffect, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { EntitySelect } from "@/shared/ui/entity-select";
import {
  COMPANY_REQUIRED_MESSAGE,
  useSelectedCompanyUuids,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";

import {
  useCreateProcedureCategoryMutation,
  useUpdateProcedureCategoryMutation,
} from "../hooks/use-procedure-categories";
import type { ProcedureCategoryRead } from "../model/types";

export interface CategoryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this category; otherwise it creates a new one. */
  category?: ProcedureCategoryRead | null;
}

export function CategoryFormDialog({ open, onOpenChange, category }: CategoryFormDialogProps) {
  const isEdit = Boolean(category);
  const createMut = useCreateProcedureCategoryMutation();
  const updateMut = useUpdateProcedureCategoryMutation();
  const isPending = createMut.isPending || updateMut.isPending;

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");

  // A new category belongs to ONE company (`ProcedureCategoryCreate`, required
  // under several selected companies); its procedures inherit it. Asked only
  // when the selection does not already name one.
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const hintedCompanyUuid = useTargetCompanyUuid();
  const [pickedCompanyUuid, setPickedCompanyUuid] = useState<string | null>(null);
  const companyUuid = pickedCompanyUuid ?? hintedCompanyUuid;
  const askCompany = !isEdit && singleCompanyId === null;

  useEffect(() => {
    if (open) {
      setName(category?.name ?? "");
      setCode(category?.code ?? "");
      setDescription(category?.description ?? "");
      setPickedCompanyUuid(null);
    }
  }, [open, category]);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      code: code.trim() || null,
      description: description.trim() || null,
    };
    try {
      if (isEdit && category) {
        await updateMut.mutateAsync({ uuid: category.uuid, data: payload });
        showSuccessToast("Category updated");
      } else {
        if (askCompany && !companyUuid) {
          showErrorToast(COMPANY_REQUIRED_MESSAGE);
          return;
        }
        await createMut.mutateAsync(withCompanyUuid(payload, companyUuid, singleCompanyId));
        showSuccessToast("Category created");
      }
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, "Could not save the category.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit category" : "New category"}</DialogTitle>
          <DialogDescription>
            Procedure categories are the top-level buckets of the catalog.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {askCompany ? (
            <div className="space-y-1.5">
              <Label className="text-xs text-label-secondary">
                Company <span className="text-accent-red">*</span>
              </Label>
              <EntitySelect
                entityType="company"
                value={companyUuid}
                onChange={setPickedCompanyUuid}
                params={{ only: selectedCompanyUuids ?? undefined }}
                placeholder="Choose a company"
              />
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label className="text-xs text-label-secondary">
              Name <span className="text-accent-red">*</span>
            </Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Engine"
              className="h-9"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-label-secondary">Code</Label>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Optional"
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-label-secondary">Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional"
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button
            onClick={() => void handleSubmit()}
            disabled={isPending || !name.trim() || (askCompany && !companyUuid)}
            className="gap-2"
          >
            {isPending && <Spinner aria-hidden />}
            {isEdit ? "Save" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
