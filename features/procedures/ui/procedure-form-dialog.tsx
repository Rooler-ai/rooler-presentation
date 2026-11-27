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
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { useCreateProcedureMutation, useUpdateProcedureMutation } from "../hooks/use-procedures";
import type { ProcedureRead } from "../model/types";

export interface ProcedureFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Category the procedure belongs to (required to create). */
  categoryUuid: string;
  /** When set, the dialog edits this procedure; otherwise it creates a new one. */
  procedure?: ProcedureRead | null;
}

export function ProcedureFormDialog({
  open,
  onOpenChange,
  categoryUuid,
  procedure,
}: ProcedureFormDialogProps) {
  const isEdit = Boolean(procedure);
  const createMut = useCreateProcedureMutation();
  const updateMut = useUpdateProcedureMutation();
  const isPending = createMut.isPending || updateMut.isPending;

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (open) {
      setName(procedure?.name ?? "");
      setCode(procedure?.code ?? "");
      setDescription(procedure?.description ?? "");
    }
  }, [open, procedure]);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    try {
      if (isEdit && procedure) {
        await updateMut.mutateAsync({
          uuid: procedure.uuid,
          data: {
            name: name.trim(),
            code: code.trim() || null,
            description: description.trim() || null,
          },
        });
        showSuccessToast("Procedure updated");
      } else {
        await createMut.mutateAsync({
          category_uuid: categoryUuid,
          name: name.trim(),
          code: code.trim() || null,
          description: description.trim() || null,
        });
        showSuccessToast("Procedure created");
      }
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, "Could not save the procedure.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit procedure" : "New procedure"}</DialogTitle>
          <DialogDescription>
            Procedures live under a category and can be picked on a work order.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-label-secondary">
              Name <span className="text-accent-red">*</span>
            </Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Oil change"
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
            disabled={isPending || !name.trim()}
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
