"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { CompanyFolderRead } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  COMPANY_REQUIRED_MESSAGE,
  companyUuidSchema,
  useSingleCompanyId,
  withCompanyUuid,
} from "@/shared/tenancy";
import {
  CompanyField,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Switch } from "@/shared/ui/components/switch";
import { IconFolder } from "@/shared/ui/icons";

import {
  useCreateCompanyFolderMutation,
  useUpdateCompanyFolderMutation,
} from "../hooks/use-company-folder-mutations";
import { ownerTypeLabel, type CompanyFolderOwnerType } from "../model/owner-types";

export type CompanyFolderFormTarget =
  | {
      mode: "create";
      parentUuid: string | null;
      /** The parent folder itself, when known — shown so the user sees where the new folder lands. */
      parent?: CompanyFolderRead | null;
      /** Document category the folder belongs to (BAC-380). */
      ownerType: CompanyFolderOwnerType;
    }
  | { mode: "rename"; folder: CompanyFolderRead; ownerType: CompanyFolderOwnerType };

/**
 * `company_uuid` is optional here because only a ROOT create needs it (a
 * subfolder takes its parent's company, a rename keeps its own); `onSubmit`
 * requires it for a root create under several companies.
 */
const companyFolderFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(255),
  is_subfolder_creation_allowed: z.boolean(),
  company_uuid: companyUuidSchema(false),
});

type CompanyFolderFormValues = z.infer<typeof companyFolderFormSchema>;

const EMPTY_FORM: CompanyFolderFormValues = {
  name: "",
  is_subfolder_creation_allowed: true,
  company_uuid: "",
};

/**
 * `Folder name '<n>' already exists in this location` is a 409 (a conflict,
 * not a bad request): it lands under the Name field with the dialog open, so
 * the user renames instead of re-opening. Anything else is toasted.
 */
const NAME_CONFLICT_FALLBACK = "A folder with this name already exists here.";

export interface CompanyFolderFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: CompanyFolderFormTarget | null;
  onSaved: () => void;
}

/** Create a root folder, add a subfolder under one, or rename/reconfigure an existing one. */
export function CompanyFolderFormDialog({
  open,
  onOpenChange,
  target,
  onSaved,
}: CompanyFolderFormDialogProps) {
  const createMutation = useCreateCompanyFolderMutation();
  const updateMutation = useUpdateCompanyFolderMutation();
  const isRename = target?.mode === "rename";
  const isPending = isRename ? updateMutation.isPending : createMutation.isPending;
  const canCreate = useCan(PERMISSIONS.FILE_CREATE);
  const canUpdate = useCan(PERMISSIONS.FILE_UPDATE);
  const canSubmit = isRename ? canUpdate : canCreate;
  // A root category folder belongs to one company: under several the dialog
  // asks which (`CompanyField`, hidden and preset under one company). A
  // subfolder inherits its parent's company and a rename never moves one.
  const isRootCreate = target?.mode === "create" && target.parentUuid === null;
  const singleCompanyId = useSingleCompanyId();
  // `full_path` comes without a leading slash (`W-9`, `W-9/2026`); the category
  // label stands in for the invisible root.
  const categoryLabel = target ? ownerTypeLabel(target.ownerType) : null;
  const basePath =
    target?.mode === "create"
      ? target.parent
        ? target.parent.full_path
        : target.parentUuid
          ? null
          : ""
      : target?.mode === "rename"
        ? target.folder.full_path
        : null;
  const location =
    basePath === null ? null : basePath === "" ? categoryLabel : `${categoryLabel} / ${basePath}`;

  const form = useForm<CompanyFolderFormValues>({
    resolver: zodResolver(companyFolderFormSchema),
    defaultValues: EMPTY_FORM,
  });

  useEffect(() => {
    if (!open || !target) return;
    form.reset(
      target.mode === "rename"
        ? {
            name: target.folder.name,
            is_subfolder_creation_allowed: target.folder.is_subfolder_creation_allowed,
            company_uuid: "",
          }
        : EMPTY_FORM,
    );
  }, [open, target, form]);

  const onError = (error: unknown) => {
    // "Needs exactly one company" (422) lands on the company field; a 403 on
    // the company stays a toast.
    if (setCompanyChoiceError(error, form.setError)) return;
    if (httpStatusOf(error) === 409) {
      form.setError("name", {
        type: "server",
        message: getApiErrorMessage(error, NAME_CONFLICT_FALLBACK),
      });
      return;
    }
    showApiErrorToast(
      error,
      isRename ? "Could not update the folder." : "Could not create the folder.",
    );
  };

  const onSubmit = (values: CompanyFolderFormValues) => {
    if (!target) return;

    const { company_uuid: companyUuid, ...fields } = values;

    if (target.mode === "rename") {
      updateMutation.mutate(
        { folderUuid: target.folder.uuid, data: fields },
        {
          onSuccess: () => {
            showSuccessToast("Folder updated");
            onSaved();
          },
          onError,
        },
      );
      return;
    }

    if (isRootCreate && singleCompanyId === null && !companyUuid) {
      form.setError("company_uuid", { type: "manual", message: COMPANY_REQUIRED_MESSAGE });
      return;
    }

    const body = { ...fields, parent_uuid: target.parentUuid, owner_type: target.ownerType };
    createMutation.mutate(
      // Children inherit the category — the API wants the same `owner_type` on
      // every level, not just the root (BAC-380) — and the company: only a
      // root folder says which company it belongs to.
      isRootCreate ? withCompanyUuid(body, companyUuid, singleCompanyId) : body,
      {
        onSuccess: () => {
          showSuccessToast("Folder created");
          onSaved();
        },
        onError,
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="gap-0 overflow-y-auto rounded-3xl p-0 sm:max-w-[420px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            {isRename ? "Rename folder" : "New folder"}
          </DialogTitle>
          <DialogClose className="cursor-pointer text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form
            id="company-folder-form"
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4 p-4"
            noValidate
          >
            {location ? (
              <p className="flex items-center gap-1.5 text-sm text-label-secondary">
                <IconFolder className="size-4 shrink-0" aria-hidden />
                <span className="min-w-0 truncate">
                  {isRename ? "" : "Inside "}
                  <span className="font-medium text-label">{location}</span>
                </span>
              </p>
            ) : null}

            {isRootCreate ? <CompanyField /> : null}

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input autoFocus maxLength={255} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_subfolder_creation_allowed"
              render={({ field }) => (
                <FormItem className="space-y-0">
                  <div className="flex h-[50px] items-center justify-between rounded-xl border border-line bg-surface px-3">
                    <Label
                      htmlFor="company-folder-allow-subfolders"
                      className="cursor-pointer text-sm font-medium text-label"
                    >
                      Allow subfolders
                    </Label>
                    <FormControl>
                      <Switch
                        id="company-folder-allow-subfolders"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </div>
                </FormItem>
              )}
            />
          </form>
        </Form>

        <div className="flex justify-end gap-2 p-4">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-9 w-25 rounded-xl border border-line bg-surface text-sm font-medium text-label transition-colors hover:bg-surface-secondary disabled:opacity-60"
          >
            Cancel
          </button>
          {canSubmit ? (
            <button
              type="submit"
              form="company-folder-form"
              disabled={isPending}
              className="h-9 w-25 rounded-xl bg-primary text-sm font-medium text-white transition-colors hover:bg-primary/75 disabled:opacity-60"
            >
              {isRename ? (isPending ? "Saving…" : "Save") : isPending ? "Creating…" : "Create"}
            </button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
