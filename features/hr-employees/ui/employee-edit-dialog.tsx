"use client";

import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { JobTitleInput } from "@/entities/employee";
import { EmploymentType } from "@/shared/api/generated/models";
import type { EmployeeRead } from "@/shared/api/generated/models";
import { DateField, FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";

import { useUpdateEmployeeMutation } from "../hooks/use-employees-query";
import {
  EMPLOYMENT_TYPE_LABELS,
  employeeFormSchema,
  employeeFormValuesToUpdate,
  employeeToFormValues,
  type EmployeeFormValues,
} from "../lib/employee-form.schema";

/**
 * A person's employment profile: position, hire date, employee or contractor,
 * last day, notes. Their name, role and access are the member's and are
 * changed in Administration → Members; their pay is a contract.
 */
export function EmployeeEditDialog({
  employee,
  onClose,
}: {
  /** The person to edit; `null` keeps the dialog closed. */
  employee: EmployeeRead | null;
  onClose: () => void;
}) {
  const formId = useId();
  const updateMutation = useUpdateEmployeeMutation();
  const isSaving = updateMutation.isPending;

  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeFormSchema),
    defaultValues: {
      job_title: "",
      hire_date: "",
      employment_type: EmploymentType.employee,
      left_on: "",
      notes: "",
    },
  });

  useEffect(() => {
    if (employee) form.reset(employeeToFormValues(employee));
  }, [employee, form]);

  const submit = form.handleSubmit((values) => {
    if (!employee) return;
    const body = employeeFormValuesToUpdate(values, employee);
    if (!body) {
      onClose();
      return;
    }
    updateMutation.mutate(
      { uuid: employee.uuid, data: body },
      {
        onSuccess: () => {
          showSuccessToast("Employee updated.");
          onClose();
        },
        onError: (error) => showApiErrorToast(error),
      },
    );
  });

  const hireDate = form.watch("hire_date");

  return (
    <FormModal
      open={employee !== null}
      onOpenChange={(open) => {
        if (!open && !isSaving) onClose();
      }}
      title={employee?.full_name || "Employee"}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={isSaving}>
            {isSaving ? <Spinner className="me-2 size-4" aria-hidden /> : null}
            Save changes
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={submit}
          className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2"
        >
          <FormField
            control={form.control}
            name="job_title"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Position</FormLabel>
                <FormControl>
                  <JobTitleInput {...field} placeholder="Accountant" disabled={isSaving} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="hire_date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Hire date</FormLabel>
                <FormControl>
                  <DateField value={field.value} onChange={field.onChange} disabled={isSaving} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="employment_type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Employment</FormLabel>
                <Select value={field.value} onValueChange={field.onChange} disabled={isSaving}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {Object.values(EmploymentType).map((value) => (
                      <SelectItem key={value} value={value}>
                        {EMPLOYMENT_TYPE_LABELS[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="left_on"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Last day</FormLabel>
                <FormControl>
                  <DateField
                    value={field.value}
                    onChange={field.onChange}
                    min={hireDate || undefined}
                    placeholder="Still with us"
                    disabled={isSaving}
                  />
                </FormControl>
                <FormDescription>
                  It does not end their contract — end that on Contracts.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Notes</FormLabel>
                <FormControl>
                  <Textarea {...field} rows={3} disabled={isSaving} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormModal>
  );
}
