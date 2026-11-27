"use client";

import { showSuccessToast } from "@/shared/ui/toast-helpers";

import { useEffect } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import {
  CompanyField,
  DateField,
  EntitySelect,
  setCompanyChoiceError,
  showApiErrorToast,
} from "@/shared/ui";
import { IssueLocationPicker } from "./issue-location-picker";
import { AssigneeSelect } from "@/entities/member";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  useSingleCompanyId,
  useResetOnCompanyChange,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";

import {
  issueFormSchema,
  issueFormValuesToRequest,
  issueToFormValues,
  ISSUE_STATUS_OPTIONS,
  type IssueFormValues,
} from "../model/issue-form-schema";
import { useCreateIssueMutation, useUpdateIssueMutation } from "../hooks/use-issue-mutations";
import { useIssueDetailQuery } from "../hooks/use-issue-detail-query";

export interface IssueFormProps {
  /** uuid of the issue being edited; `null` → create mode. */
  issueId: string | null;
  onCancel: () => void;
  onSaved: () => void;
}

export function IssueForm({ issueId, onCancel, onSaved }: IssueFormProps) {
  const isEdit = Boolean(issueId);
  const canSubmit = useCan(isEdit ? PERMISSIONS.ISSUE_UPDATE : PERMISSIONS.ISSUE_CREATE);
  const { data: issue, isLoading: isLoadingIssue } = useIssueDetailQuery(issueId);

  const createMutation = useCreateIssueMutation();
  const updateMutation = useUpdateIssueMutation();

  const form = useForm<IssueFormValues>({
    resolver: zodResolver(issueFormSchema) as unknown as Resolver<IssueFormValues>,
    defaultValues: issueToFormValues(null),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const { reset, control, watch, setValue, setError } = form;
  useEffect(() => {
    if (issue) reset(issueToFormValues(issue));
    else if (!issueId) reset(issueToFormValues(null));
  }, [issue, issueId, reset]);

  const unitType = watch("unit_type");
  const categoryUuid = watch("procedure_category_uuid");
  const singleCompanyId = useSingleCompanyId();
  // Edit: the issue's own company. Create: the field's pick, else the page's
  // one company; `null` under several until one is chosen.
  const companyUuid = useTargetCompanyUuid(useWatch({ control, name: "company_uuid" }) || null);

  // A unit, procedure or work order picked for one company is a 400 under
  // another, and the assignee must have access to the issue's company, so the
  // operator's company change (not the field's own preset) empties those pickers.
  useResetOnCompanyChange(
    form,
    ["unit_uuid", "procedure_category_uuid", "procedure_uuid", "work_order_uuid", "assignee_uuid"],
    "",
  );

  const isBusy =
    createMutation.isPending || updateMutation.isPending || form.formState.isSubmitting;

  const handleValidSubmit = async (values: IssueFormValues) => {
    try {
      const payload = issueFormValuesToRequest(values);
      if (issueId) {
        await updateMutation.mutateAsync({ uuid: issueId, data: payload });
        showSuccessToast("Issue updated");
      } else {
        await createMutation.mutateAsync(
          withCompanyUuid(payload, values.company_uuid, singleCompanyId),
        );
        showSuccessToast("Issue created");
      }
      onSaved();
    } catch (error) {
      if (!setCompanyChoiceError(error, setError)) {
        showApiErrorToast(error, "Failed to save issue");
      }
    }
  };

  if (isEdit && isLoadingIssue) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner />
      </div>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleValidSubmit)} className="flex flex-col gap-6">
        <div className="space-y-4">
          {/* An existing issue stays in its company — only a new one asks. */}
          {isEdit ? null : <CompanyField />}
          <FormField
            control={control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Name <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input placeholder="Issue name" autoComplete="off" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ISSUE_STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={control}
              name="unit_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Type <span className="text-destructive">*</span>
                  </FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      field.onChange(v);
                      setValue("unit_uuid", "");
                    }}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="truck">Truck</SelectItem>
                      <SelectItem value="trailer">Trailer</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={control}
              name="unit_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {unitType === "trailer" ? "Trailer" : "Truck"}{" "}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <EntitySelect
                      key={unitType}
                      entityType={unitType}
                      value={field.value || null}
                      onChange={(uuid) => field.onChange(uuid ?? "")}
                      placeholder={unitType === "trailer" ? "Select trailer" : "Select truck"}
                      params={{ companyUuid, allowUnavailable: true }}
                      disabled={!companyUuid}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={control}
            name="assignee_uuid"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Assignee</FormLabel>
                <FormControl>
                  <AssigneeSelect
                    value={field.value || null}
                    onChange={(uuid) => field.onChange(uuid ?? "")}
                    companyUuid={companyUuid}
                    placeholder="Select assignee"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={control}
              name="procedure_category_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <FormControl>
                    <EntitySelect
                      entityType="procedure_category"
                      params={{ companyUuid }}
                      value={field.value || null}
                      onChange={(uuid) => {
                        field.onChange(uuid ?? "");
                        setValue("procedure_uuid", "");
                      }}
                      allowNone
                      placeholder="Select category"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={control}
              name="procedure_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Procedure</FormLabel>
                  <FormControl>
                    <EntitySelect
                      entityType="procedure"
                      value={field.value || null}
                      onChange={(uuid) => field.onChange(uuid ?? "")}
                      allowNone
                      disabled={!categoryUuid}
                      placeholder={categoryUuid ? "Select procedure" : "Select category first"}
                      params={{ category_uuid: categoryUuid || undefined, companyUuid }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={control}
              name="due_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Due date</FormLabel>
                  <FormControl>
                    <DateField
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pick a date"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={control}
              name="work_order_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Work order</FormLabel>
                  <FormControl>
                    {/*
                      `allowNone` because an issue with no work order is the
                      normal case — clearing sends `null`. EntitySelect resolves
                      the seeded uuid to `WO #<number>` on its own, so editing an
                      existing issue never shows a bare uuid.
                    */}
                    <EntitySelect
                      entityType="work_order"
                      params={{ companyUuid }}
                      value={field.value || null}
                      onChange={(uuid) => field.onChange(uuid ?? "")}
                      allowNone
                      placeholder="Link a work order (optional)"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={control}
            name="latitude"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Issue location</FormLabel>
                <FormControl>
                  {/*
                    Optional, and deliberately not pre-filled from the truck's
                    live position: the backend never derives this pin from
                    telematics, and a guessed location is worse than none when
                    it is what repair-shop search will centre on.
                  */}
                  <IssueLocationPicker
                    latitude={field.value}
                    longitude={watch("longitude")}
                    onChange={(next) => {
                      field.onChange(next.latitude);
                      setValue("longitude", next.longitude, { shouldDirty: true });
                    }}
                    placeholder="Where is the truck? (optional)"
                  />
                </FormControl>
                <FormDescription>Repair-shop search on the task needs this pin.</FormDescription>
                <FormMessage>{form.formState.errors.longitude?.message}</FormMessage>
              </FormItem>
            )}
          />

          <FormField
            control={control}
            name="note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Note</FormLabel>
                <FormControl>
                  <Textarea rows={3} placeholder="Optional note" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isBusy}>
            Cancel
          </Button>
          {canSubmit ? (
            <Button type="submit" disabled={isBusy} className="flex-1">
              {isBusy ? (
                <>
                  <Spinner className="mr-2" />
                  Saving...
                </>
              ) : issueId ? (
                "Save changes"
              ) : (
                "Create Task"
              )}
            </Button>
          ) : null}
        </div>
      </form>
    </Form>
  );
}
