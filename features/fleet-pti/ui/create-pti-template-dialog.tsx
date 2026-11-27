"use client";

import { useState } from "react";

import {
  COMPANY_REQUIRED_MESSAGE,
  useSelectedCompanyUuids,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import {
  FloatingLabel,
  FormModal,
  FormModalFooter,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { EntitySelect } from "@/shared/ui/entity-select";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import { Switch } from "@/shared/ui/components/switch";
import { cn } from "@/shared/lib/cn";

import { useCreatePtiTemplateMutation } from "../hooks/use-pti-template-mutations";

export interface CreatePtiTemplateDialogProps {
  open: boolean;
  onCancel: () => void;
  /** Where to travel once the template exists — its own real page. */
  basePath: string;
}

/**
 * Name / description / active, asked up front (Figma — "New PTI Template"):
 * the template is created from this alone, before any step exists, so the
 * builder it lands on always has a real uuid — a step's instruction-image
 * upload is scoped to the template, not the step, and has nothing to upload
 * against until the template does.
 */
export function CreatePtiTemplateDialog({
  open,
  onCancel,
  basePath,
}: CreatePtiTemplateDialogProps) {
  const router = useScopedRouter();
  const createMutation = useCreatePtiTemplateMutation();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [pickedCompanyUuid, setPickedCompanyUuid] = useState<string | null>(null);

  // Same "one target company" rule as any other company-owned create form —
  // asked only when the selection doesn't already name one.
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const hintedCompanyUuid = useTargetCompanyUuid();
  const companyUuid = pickedCompanyUuid ?? hintedCompanyUuid;
  const askCompany = singleCompanyId === null;

  const handleCreate = async () => {
    if (!name.trim()) {
      showErrorToast("Template name is required");
      return;
    }
    if (askCompany && !companyUuid) {
      showErrorToast(COMPANY_REQUIRED_MESSAGE);
      return;
    }
    try {
      const created = await createMutation.mutateAsync(
        withCompanyUuid(
          { name: name.trim(), description: description.trim() || null, is_active: isActive },
          companyUuid,
          singleCompanyId,
        ),
      );
      showSuccessToast("Template created");
      router.replace(`${basePath}/${created.uuid}`);
    } catch (error) {
      showApiErrorToast(error);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => (!next ? onCancel() : undefined)}
      title="New PTI Template"
      footer={
        <FormModalFooter
          onCancel={onCancel}
          onSubmit={() => void handleCreate()}
          submitLabel="Create"
          pendingLabel="Creating…"
          isPending={createMutation.isPending}
        />
      }
    >
      <div className="flex flex-col gap-2">
        {askCompany ? (
          <div className="group relative">
            <FloatingLabel
              standalone
              floated={Boolean(companyUuid)}
              floatOnFocus={false}
              trailingIcon
            >
              Company <span className="text-accent-red">*</span>
            </FloatingLabel>
            <EntitySelect
              entityType="company"
              value={companyUuid}
              onChange={setPickedCompanyUuid}
              params={{ only: selectedCompanyUuids ?? undefined }}
              placeholder=""
              className={cn(
                floatingFieldSelectClassName,
                companyUuid && floatingFieldFloatedPadding,
              )}
            />
          </div>
        ) : null}

        <div className="group relative">
          <FloatingLabel standalone floated={Boolean(name)}>
            Name <span className="text-accent-red">*</span>
          </FloatingLabel>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={cn(floatingFieldInputClassName, name && floatingFieldFloatedPadding)}
          />
        </div>

        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description"
          className="h-[110px] resize-none rounded-[14px] border-line bg-surface p-3 text-sm font-medium text-label shadow-none placeholder:text-label-secondary"
        />

        <div className="flex min-h-16 min-w-0 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3 py-2.5">
          <div className="flex min-w-0 flex-col justify-center gap-0.5">
            <label
              htmlFor="new-pti-template-active"
              className="min-w-0 truncate text-sm font-medium text-label"
            >
              Active
            </label>
            <p className="text-xs/4 font-medium text-label-secondary">
              Inactive templates can&apos;t be scheduled for drivers.
            </p>
          </div>
          <Switch id="new-pti-template-active" checked={isActive} onCheckedChange={setIsActive} />
        </div>
      </div>
    </FormModal>
  );
}
