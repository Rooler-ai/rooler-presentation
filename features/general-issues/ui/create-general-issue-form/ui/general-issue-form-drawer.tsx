"use client";

import React, { useEffect } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { DepartmentSelector } from "@/entities/department";
import {
  GENERAL_ISSUE_PRIORITY_OPTIONS,
  GENERAL_ISSUE_STATUS_OPTIONS,
  type SelectOption,
} from "@/features/general-issues/model";
import {
  useCreateGeneralIssueMutation,
  useUpdateGeneralIssueMutation,
} from "@/features/general-issues/hooks/use-general-issue-mutations";
import {
  GeneralIssueStatus,
  type GeneralIssueCreate,
  type GeneralIssueListRead,
} from "@/shared/api/generated/models";
import { createGeneralIssueFormSchema, type CreateGeneralIssueFormValues } from "@/shared/schemas";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import {
  COMPANY_REQUIRED_MESSAGE,
  companyUuidSchema,
  useResetOnCompanyChange,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import {
  CompanyField,
  TableStatusDot,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { AssigneeSelect } from "@/entities/member";
import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/shared/ui/components/drawer";
import { Textarea } from "@/shared/ui/components/textarea";

/**
 * The form values plus the company a new issue is filed under
 * (`GeneralIssueCreate.company_uuid`, required under several selected
 * companies). Never sent on edit — an issue does not move.
 */
type GeneralIssueFormValues = CreateGeneralIssueFormValues & { company_uuid: string };

/**
 * Optional in the schema: one form serves create and edit, and only create
 * asks — `handleSubmit` requires it there (the field is preset and hidden
 * under one selected company).
 */
const generalIssueFormSchema = createGeneralIssueFormSchema.extend({
  company_uuid: companyUuidSchema(false),
});

const DEFAULT_VALUES: GeneralIssueFormValues = {
  company_uuid: "",
  title: "",
  status: GeneralIssueStatus.open,
  priority: null,
  assigned_department_uuid: null,
  assignee_uuid: null,
  description: "",
};

const ref = (v: string | null | undefined): string | null => (v ? v : null);
const textOrNull = (v: string | undefined): string | null => (v?.trim() ? v.trim() : null);

/** Inverse of {@link toPayload}: prefill the form from an existing issue. */
function issueToFormValues(i: GeneralIssueListRead): GeneralIssueFormValues {
  return {
    company_uuid: i.company?.uuid ?? "",
    title: i.title,
    status: i.status,
    priority: i.priority ?? null,
    assigned_department_uuid: i.assigned_department?.uuid ?? null,
    assignee_uuid: i.assignee?.uuid ?? null,
    description: i.description ?? "",
  };
}

/** Map validated form values to the backend create/update payload. */
function toPayload(v: CreateGeneralIssueFormValues): GeneralIssueCreate {
  return {
    title: v.title.trim(),
    status: v.status,
    priority: textOrNull(v.priority ?? undefined),
    assigned_department_uuid: ref(v.assigned_department_uuid),
    assignee_uuid: ref(v.assignee_uuid),
    description: textOrNull(v.description),
  };
}

/** Enum dropdown with a colored dot, driven by an options list. */
function OptionSelect({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string | null | undefined;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder: string;
}) {
  const selected = options.find((o) => o.value === value);
  return (
    <Select value={value ?? undefined} onValueChange={onChange}>
      <FormControl>
        <SelectTrigger className="h-8 text-sm">
          <SelectValue placeholder={placeholder}>
            {selected && (
              <span className="flex items-center gap-2">
                <TableStatusDot color={selected.color} />
                {selected.label}
              </span>
            )}
          </SelectValue>
        </SelectTrigger>
      </FormControl>
      <SelectContent>
        {options.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            <span className="flex items-center gap-2">
              <TableStatusDot color={item.color} />
              {item.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Titled group of form fields — keeps the drawer scannable. */
function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <h3 className="border-b pb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

export type GeneralIssueFormMode = "create" | "edit";

export interface GeneralIssueFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "create" opens a blank form; "edit" prefills from {@link issue}. */
  mode: GeneralIssueFormMode;
  /** The issue being edited — required in "edit" mode. */
  issue?: GeneralIssueListRead | null;
  /** Optional callback after a successful save (e.g. extra cache work). */
  onSaved?: () => void | Promise<void>;
  /**
   * Create only: the company to preset (the Create menu's "For company"
   * pick). The field still shows under several selected companies.
   */
  companyUuid?: string | null;
}

/**
 * Shared create/edit drawer — one form, one Drawer, mode switched via `mode`.
 * Create posts a new issue; edit PATCHes the existing one (prefilled from the
 * row's source item). Both invalidate the list cache so the table refreshes.
 *
 * Lives in the widgets layer (the cross-cutting composition layer) so it can
 * reuse the `DepartmentSelector` feature component without coupling features.
 */
export function GeneralIssueFormDrawer({
  open,
  onOpenChange,
  mode,
  issue = null,
  onSaved,
  companyUuid = null,
}: GeneralIssueFormDrawerProps) {
  const isMobile = useIsMobile();
  const isEdit = mode === "edit";
  const createIssue = useCreateGeneralIssueMutation();
  const updateIssue = useUpdateGeneralIssueMutation();
  const singleCompanyId = useSingleCompanyId();

  const form = useForm<GeneralIssueFormValues>({
    resolver: zodResolver(generalIssueFormSchema) as unknown as Resolver<GeneralIssueFormValues>,
    defaultValues: DEFAULT_VALUES,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  // The issue's company (edit: its own; create: the picked / preset one) —
  // the assignee must have access to it.
  const assigneeCompanyUuid = useTargetCompanyUuid(
    useWatch({ control: form.control, name: "company_uuid" }) || null,
  );
  // An assignee picked for one company may have no access to another, so the
  // operator's company change (not the field's own preset) empties the pick.
  useResetOnCompanyChange(form, ["assignee_uuid"], null);

  // Prefill (edit) or clear (create) whenever the drawer opens for a new target.
  useEffect(() => {
    if (!open) return;
    form.reset(
      isEdit && issue
        ? issueToFormValues(issue)
        : { ...DEFAULT_VALUES, company_uuid: companyUuid ?? "" },
    );
  }, [open, isEdit, issue, form, companyUuid]);

  const handleOpenChange = (value: boolean) => {
    if (!value) form.reset(DEFAULT_VALUES);
    onOpenChange(value);
  };

  const handleSubmit = async (values: GeneralIssueFormValues) => {
    if (!isEdit && !values.company_uuid) {
      form.setError("company_uuid", { type: "required", message: COMPANY_REQUIRED_MESSAGE });
      return;
    }
    const payload = toPayload(values);
    try {
      if (isEdit && issue) {
        await updateIssue.mutateAsync({ uuid: issue.uuid, payload });
        showSuccessToast("Issue updated.");
      } else {
        await createIssue.mutateAsync(
          withCompanyUuid(payload, values.company_uuid, singleCompanyId),
        );
        showSuccessToast("Issue created.");
      }
      await onSaved?.();
      handleOpenChange(false);
    } catch (error) {
      if (setCompanyChoiceError(error, form.setError)) return;
      showApiErrorToast(error, `Failed to ${isEdit ? "update" : "create"} issue`);
    }
  };

  const title = isEdit ? "Edit Issue" : "Create Issue";
  const submitLabel = isEdit ? "Save Changes" : "Create Issue";
  const isSubmitting =
    form.formState.isSubmitting || createIssue.isPending || updateIssue.isPending;

  const body = (
    <div className="grid gap-6 py-2">
      <FormSection title="General Information">
        {isEdit ? null : <CompanyField />}
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  placeholder="Issue title"
                  className="h-8 text-sm"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-3">
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <OptionSelect
                  value={field.value}
                  onChange={field.onChange}
                  options={GENERAL_ISSUE_STATUS_OPTIONS}
                  placeholder="Select status…"
                />
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Priority</FormLabel>
                <OptionSelect
                  value={field.value}
                  onChange={field.onChange}
                  options={GENERAL_ISSUE_PRIORITY_OPTIONS}
                  placeholder="Select priority…"
                />
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </FormSection>

      <FormSection title="Assignment">
        <div className="grid grid-cols-2 gap-3">
          <FormField
            control={form.control}
            name="assigned_department_uuid"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Assigned Department</FormLabel>
                <FormControl>
                  <DepartmentSelector
                    value={field.value ?? null}
                    onChange={field.onChange}
                    placeholder="Select department…"
                    className="h-8"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="assignee_uuid"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Assignee</FormLabel>
                <FormControl>
                  <AssigneeSelect
                    value={field.value ?? null}
                    onChange={field.onChange}
                    companyUuid={assigneeCompanyUuid}
                    placeholder="Select assignee…"
                    className="h-8"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </FormSection>

      <FormSection title="Description">
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  value={field.value ?? ""}
                  placeholder="Describe the issue…"
                  rows={4}
                  className="text-sm"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </FormSection>
    </div>
  );

  const footer = (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={isSubmitting}
        onClick={() => handleOpenChange(false)}
      >
        Cancel
      </Button>
      <Button type="submit" size="sm" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            Saving…
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)}>
              <DrawerHeader className="text-left">
                <DrawerTitle>{title}</DrawerTitle>
              </DrawerHeader>
              <div className="max-h-[75vh] overflow-y-auto px-4">{body}</div>
              <DrawerFooter className="flex-row justify-end gap-2">{footer}</DrawerFooter>
            </form>
          </Form>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className="flex !max-w-xl flex-col overflow-y-auto">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex min-h-0 flex-1 flex-col">
            <SheetHeader className="mt-6">
              <SheetTitle>{title}</SheetTitle>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-1">{body}</div>
            <SheetFooter className="flex-row justify-end gap-2">{footer}</SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
