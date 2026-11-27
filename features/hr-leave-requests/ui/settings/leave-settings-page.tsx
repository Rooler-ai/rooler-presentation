"use client";

import { useEffect, useId } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, type Resolver } from "react-hook-form";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { leaveSettingsFormSchema, type LeaveSettingsFormValues } from "@/shared/schemas";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  SettingRow,
  SettingsFormLock,
  SettingsNumberInput,
  SettingsPageHeader,
  SettingsSaveBar,
  SettingsSection,
} from "@/shared/ui/settings-page";

import {
  useLeaveSettingsQuery,
  useSaveLeaveSettingsMutation,
} from "../../hooks/use-leave-settings";
import type { LeaveSettingsRead } from "../../model/types";

/** Administration › HR settings › Leave. Read-only without `leave_settings:update`. */
export function LeaveSettingsPage() {
  const query = useLeaveSettingsQuery();
  const canEdit = useCan(PERMISSIONS.LEAVE_SETTINGS_UPDATE);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-6">
      <SettingsPageHeader
        title="Leave"
        description="Decide when Rooler asks what to do about a driver who hasn't come back from leave."
      />
      {query.isPending ? (
        <Skeleton className="h-32 rounded-2xl" />
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the leave settings."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <LeaveSettingsForm settings={query.data} canEdit={canEdit} />
      )}
    </div>
  );
}

function LeaveSettingsForm({
  settings,
  canEdit,
}: {
  settings: LeaveSettingsRead;
  canEdit: boolean;
}) {
  const formId = useId();
  const save = useSaveLeaveSettingsMutation();
  const form = useForm<LeaveSettingsFormValues>({
    resolver: zodResolver(leaveSettingsFormSchema) as unknown as Resolver<LeaveSettingsFormValues>,
    defaultValues: { leave_review_days: settings.leave_review_days },
  });
  const { isDirty, errors } = form.formState;

  useEffect(() => {
    if (!isDirty) form.reset({ leave_review_days: settings.leave_review_days });
  }, [settings.leave_review_days, isDirty, form]);

  const submit = form.handleSubmit(async (values) => {
    try {
      const read = await save.mutateAsync({
        leave_review_days: values.leave_review_days,
        company_uuid: settings.company.uuid,
      });
      form.reset({ leave_review_days: read.leave_review_days });
      showSuccessToast("Leave settings saved");
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not save the leave settings.");
    }
  });

  return (
    <form id={formId} onSubmit={submit} className="flex flex-1 flex-col gap-3">
      <SettingsFormLock locked={!canEdit || save.isPending}>
        <SettingsSection title="Long leave">
          <SettingRow
            label="Review after"
            description="Days past the expected return before the card “Return or separate?” opens for whoever approved the leave."
            error={errors.leave_review_days?.message}
            control={
              <Controller
                control={form.control}
                name="leave_review_days"
                render={({ field }) => (
                  <SettingsNumberInput
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    suffix="days"
                    invalid={Boolean(errors.leave_review_days)}
                    aria-label="Days past the expected return before review"
                  />
                )}
              />
            }
          />
        </SettingsSection>
      </SettingsFormLock>
      {canEdit ? (
        <SettingsSaveBar
          isDirty={isDirty}
          isSaving={save.isPending}
          onDiscard={() => form.reset()}
          formId={formId}
        />
      ) : null}
    </form>
  );
}
