"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import { useForm, type Control, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  EditSwitchField,
  EditTextField,
  EditTextareaField,
  FloatingLabel,
  FormDrawer,
  floatingFieldFloatedPadding,
  floatingFieldMultiClassName,
  floatingFieldSelectClassName,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { ComboboxSelector } from "@/shared/ui/components/combobox-selector";
import { Button } from "@/shared/ui/components/button";
import { IconChevronDown } from "@/shared/ui/icons";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { cn } from "@/shared/lib/cn";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import {
  VISIBILITY_FIELDS,
  departmentFormSchema,
  departmentFormValuesToCreate,
  departmentFormValuesToUpdate,
  departmentToFormValues,
  postFieldOfError,
  withPostsAsMembers,
  type DepartmentFormValues,
} from "../model/department-form-schema";
import {
  useDepartmentPostOptions,
  type DepartmentPostOption,
} from "../hooks/use-department-post-options";
import {
  useCreateDepartmentMutation,
  useUpdateDepartmentMutation,
} from "../hooks/use-department-mutations";
import { RolesMultiSelector } from "./roles-multi-selector";
import { MembersMultiSelector } from "./members-multi-selector";
import type { DepartmentDetailRead, DepartmentRead } from "../model/types";

const FORM_ID = "department-form";

/** The 50px float-label frame for a chips multi-select: grows with its chips. */
const multiFieldClass = (hasValue: boolean) =>
  cn(
    floatingFieldMultiClassName,
    hasValue
      ? floatingFieldFloatedPadding
      : // Match the label's lift while focused, so typed text clears the shrunk label.
        "group-focus-within:pt-[22px] group-focus-within:pb-2",
  );

/** One float-labelled multi-select row — the label floats once anything is picked. */
function MultiField({
  label,
  floated,
  children,
}: {
  label: string;
  floated: boolean;
  children: ReactNode;
}) {
  return (
    <FormItem className="group relative min-w-0 grid-cols-1">
      <FloatingLabel floated={floated}>{label}</FloatingLabel>
      <FormControl>{children}</FormControl>
      <IconChevronDown
        className="pointer-events-none absolute top-[15px] right-3 size-5 text-label-secondary"
        aria-hidden="true"
      />
      <FormMessage />
    </FormItem>
  );
}

/** One float-labelled single person picker — the Manager / Delegate rows. */
function PostField({
  name,
  label,
  control,
  options,
  isLoading,
  onLoadMore,
  hasMore,
  onPicked,
}: {
  name: "manager_user_uuid" | "delegate_user_uuid";
  label: string;
  control: Control<DepartmentFormValues>;
  options: DepartmentPostOption[];
  isLoading: boolean;
  onLoadMore?: () => void;
  hasMore: boolean;
  onPicked?: (uuid: string) => void;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="group relative min-w-0 grid-cols-1">
          <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false} trailingIcon>
            {label}
          </FloatingLabel>
          <FormControl>
            <ComboboxSelector
              value={field.value || null}
              onChange={(uuid) => {
                field.onChange(uuid ?? "");
                if (uuid) onPicked?.(uuid);
              }}
              options={options}
              allowNone
              enableLocalFilter
              placeholder=""
              searchPlaceholder="Search members…"
              emptyMessage="No members found."
              isLoading={isLoading}
              onLoadMore={onLoadMore}
              hasMore={hasMore}
              className={cn(
                floatingFieldSelectClassName,
                field.value && floatingFieldFloatedPadding,
              )}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export interface DepartmentFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * When set, the drawer edits this department; otherwise it creates a new one.
   * Pass the DETAIL read for an edit — only it carries the include / exclude lists.
   */
  department?: DepartmentRead | DepartmentDetailRead | null;
}

/**
 * Create / edit department drawer (Figma 4323:84595): one form, mode switched by
 * the presence of `department`. Create POSTs, edit PATCHes; both invalidate the
 * departments cache. Membership is rule-based — the holders of `Roles`, plus
 * `Include members`, minus `Exclude members`.
 */
export function DepartmentFormDrawer({
  open,
  onOpenChange,
  department = null,
}: DepartmentFormDrawerProps) {
  const isEdit = Boolean(department);
  // RBAC: `department:update` when editing, `department:create` otherwise — no
  // permission hides the submit (entry points are gated by the hosts too).
  const canSubmit = useCan(isEdit ? PERMISSIONS.DEPARTMENT_UPDATE : PERMISSIONS.DEPARTMENT_CREATE);
  const createMutation = useCreateDepartmentMutation();
  const updateMutation = useUpdateDepartmentMutation();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentFormSchema) as unknown as Resolver<DepartmentFormValues>,
    defaultValues: departmentToFormValues(department),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // Prefill (edit) or clear (create) whenever the drawer opens for a new target.
  useEffect(() => {
    if (!open) return;
    form.reset(departmentToFormValues(department));
  }, [open, department, form]);

  const handleOpenChange = (value: boolean) => {
    if (!value) form.reset(departmentToFormValues(null));
    onOpenChange(value);
  };

  // Both member pickers are scoped by the selected roles, and each hides what the
  // other holds — a person cannot be included and excluded at once.
  const selectedRoleUuids = form.watch("role_uuids") ?? [];
  const includeUuids = form.watch("include_user_uuids") ?? [];
  const excludeUuids = form.watch("exclude_user_uuids") ?? [];
  const managerUuid = form.watch("manager_user_uuid") ?? "";
  const detail = department && "included_members" in department ? department : null;

  const knownPeople = useMemo(
    () => [department?.manager, department?.delegate, ...(detail?.included_members ?? [])],
    [department?.manager, department?.delegate, detail?.included_members],
  );
  const posts = useDepartmentPostOptions({
    roleUuids: selectedRoleUuids,
    includeUuids,
    excludeUuids,
    knownPeople,
  });
  // The delegate is never the manager.
  const delegateOptions = useMemo(
    () => posts.options.filter((option) => option.value !== managerUuid),
    [posts.options, managerUuid],
  );

  const handleSubmit = async (formValues: DepartmentFormValues) => {
    // A manager / delegate who is not a member yet joins in the same request.
    const initial = departmentToFormValues(department);
    const values = withPostsAsMembers(formValues, posts.roleHolderUuids, initial);
    try {
      if (department) {
        await updateMutation.mutateAsync({
          uuid: department.uuid,
          data: departmentFormValuesToUpdate(values, initial),
        });
        showSuccessToast("Department updated.");
      } else {
        await createMutation.mutateAsync(departmentFormValuesToCreate(values));
        showSuccessToast("Department created.");
      }
      handleOpenChange(false);
    } catch (error: unknown) {
      // A refused manager / delegate: the backend's sentence under its field.
      const message = getApiErrorMessage(error, "");
      const field = message ? postFieldOfError(message) : null;
      if (field) {
        form.setError(field, { type: "server", message });
        return;
      }
      showApiErrorToast(
        error,
        isEdit ? "The department could not be updated." : "The department could not be created.",
      );
    }
  };

  return (
    <FormDrawer
      open={open}
      onOpenChange={handleOpenChange}
      title={isEdit ? "Edit department" : "Create department"}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 w-[100px] cursor-pointer rounded-xl border-line"
            disabled={isSubmitting}
            onClick={() => handleOpenChange(false)}
          >
            Cancel
          </Button>
          {canSubmit ? (
            <Button
              type="submit"
              form={FORM_ID}
              className="h-9 w-[100px] cursor-pointer rounded-xl"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Saving…" : isEdit ? "Save" : "Create"}
            </Button>
          ) : null}
        </>
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(handleSubmit)}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-2">
            <EditTextField control={form.control} name="name" label="Name" required />

            <FormField
              control={form.control}
              name="role_uuids"
              render={({ field }) => (
                <MultiField label="Roles" floated={(field.value ?? []).length > 0}>
                  <RolesMultiSelector
                    value={field.value ?? []}
                    onChange={field.onChange}
                    knownRoles={department?.roles ?? []}
                    placeholder=""
                    hideClearAllButton
                    className={multiFieldClass((field.value ?? []).length > 0)}
                  />
                </MultiField>
              )}
            />

            <FormField
              control={form.control}
              name="include_user_uuids"
              render={({ field }) => (
                <MultiField label="Include members" floated={(field.value ?? []).length > 0}>
                  <MembersMultiSelector
                    mode="include"
                    roleUuids={selectedRoleUuids}
                    value={field.value ?? []}
                    onChange={field.onChange}
                    placeholder=""
                    hideClearAllButton
                    excludeUuids={excludeUuids}
                    knownMembers={detail?.included_members ?? []}
                    className={multiFieldClass((field.value ?? []).length > 0)}
                  />
                </MultiField>
              )}
            />

            <FormField
              control={form.control}
              name="exclude_user_uuids"
              render={({ field }) => (
                <MultiField label="Exclude members" floated={(field.value ?? []).length > 0}>
                  <MembersMultiSelector
                    mode="exclude"
                    roleUuids={selectedRoleUuids}
                    value={field.value ?? []}
                    onChange={field.onChange}
                    placeholder=""
                    hideClearAllButton
                    excludeUuids={includeUuids}
                    knownMembers={detail?.excluded_members ?? []}
                    className={multiFieldClass((field.value ?? []).length > 0)}
                  />
                </MultiField>
              )}
            />

            <PostField
              name="manager_user_uuid"
              label="Manager"
              control={form.control}
              options={posts.options}
              isLoading={posts.isLoading || posts.isFetchingNextPage}
              onLoadMore={posts.fetchNextPage}
              hasMore={posts.hasNextPage}
              onPicked={(uuid) => {
                // The delegate cannot be the manager — picking them as manager frees the post.
                if (form.getValues("delegate_user_uuid") === uuid) {
                  form.setValue("delegate_user_uuid", "");
                }
              }}
            />
            <PostField
              name="delegate_user_uuid"
              label="Delegate"
              control={form.control}
              options={delegateOptions}
              isLoading={posts.isLoading || posts.isFetchingNextPage}
              onLoadMore={posts.fetchNextPage}
              hasMore={posts.hasNextPage}
            />

            <EditSwitchField control={form.control} name="is_active" label="Active" />
            <EditSwitchField
              control={form.control}
              name="auto_assign"
              label="Assign tasks automatically"
              description="Off: tasks wait in the department's queue for someone to take them."
            />
            <EditTextareaField control={form.control} name="description" label="Notes" />
          </div>

          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <h3 className="shrink-0 text-base/5 font-semibold text-label">Visibility Settings</h3>
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-2">
              {VISIBILITY_FIELDS.map(({ name, label }) => (
                <EditSwitchField key={name} control={form.control} name={name} label={label} />
              ))}
            </div>
          </section>
        </form>
      </Form>
    </FormDrawer>
  );
}
