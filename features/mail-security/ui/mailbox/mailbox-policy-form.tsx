"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  MAIL_SECURITY_LEVEL_LABELS,
  mailSecurityActionLabel,
  mailSecurityActionOptions,
  mailboxLevelRows,
  useUpdateMailboxPolicyMutation,
} from "@/entities/mail-security";
import type { MailSecurityMailboxPolicyRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import { IconInfoCircle, IconLock01 } from "@/shared/ui/icons";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsSaveBar,
  SettingsSection,
  SettingsSectionNotice,
} from "@/shared/ui/settings-page";

import {
  MAILBOX_POLICY_RESET_BODY,
  hasMailboxChoices,
  mailboxPolicyFormSchema,
  mailboxPolicyFormToUpdate,
  mailboxPolicyToFormValues,
  type MailboxPolicyFormValues,
} from "../../lib/mailbox-policy-form";

/**
 * The mailbox's own policy (`GET` / `PUT /mail-security/mailboxes/{uuid}/policy`):
 * on / off and, per flagged level, what happens to such a message. Options below
 * the organization minimum are disabled; each row names the organization
 * default. Read-only without `personal_integration:update`, or when the
 * organization does not let users override (`allow_user_override: false`).
 * Saved with the floating Discard / Save bar (the lists sit below the form, so
 * a page-bottom band would sit under them). The hook toasts failures (the 422
 * `detail` included); a refetch re-seeds a clean form only.
 */
export function MailboxPolicyForm({ policy }: { policy: MailSecurityMailboxPolicyRead }) {
  const formId = useId();
  const enabledId = useId();
  const canUpdate = useCan(PERMISSIONS.PERSONAL_INTEGRATION_UPDATE);
  const save = useUpdateMailboxPolicyMutation(policy.connection_uuid);
  const reset = useUpdateMailboxPolicyMutation(policy.connection_uuid);
  const isSaving = save.isPending || reset.isPending;
  const overridable = policy.allow_user_override;
  const editable = canUpdate && overridable;

  const rows = useMemo(() => mailboxLevelRows(policy), [policy]);

  const form = useForm<MailboxPolicyFormValues>({
    resolver: zodResolver(mailboxPolicyFormSchema),
    defaultValues: mailboxPolicyToFormValues(policy, rows),
  });
  const { isDirty } = form.formState;

  // A background refetch re-seeds a clean form only — unsaved edits are never wiped.
  const loaded = useRef(policy);
  useEffect(() => {
    if (policy === loaded.current || isDirty) return;
    loaded.current = policy;
    form.reset(mailboxPolicyToFormValues(policy, rows));
  }, [policy, rows, isDirty, form]);

  const reseed = (updated: MailSecurityMailboxPolicyRead) => {
    loaded.current = updated;
    form.reset(mailboxPolicyToFormValues(updated, mailboxLevelRows(updated)));
  };

  const onSubmit = form.handleSubmit((values) => {
    const body = mailboxPolicyFormToUpdate(values, policy, rows);
    if (!body) {
      form.reset(values);
      return;
    }
    save.mutate(body, {
      onSuccess: (updated) => {
        reseed(updated);
        showSuccessToast("Mail security settings saved.");
      },
    });
  });

  const onResetToDefaults = () =>
    reset.mutate(MAILBOX_POLICY_RESET_BODY, {
      onSuccess: (updated) => {
        reseed(updated);
        showSuccessToast("Back to your organization's defaults.");
      },
    });

  const notices = [
    !overridable ? (
      <SettingsSectionNotice key="org" icon={<IconLock01 className="text-label-tertiary" />}>
        Set by your organization. Ask an admin to change how messages are handled.
      </SettingsSectionNotice>
    ) : null,
    policy.capabilities.provider_label === false ? (
      <SettingsSectionNotice key="label" icon={<IconInfoCircle className="text-label-tertiary" />}>
        Your mail provider doesn&apos;t show Rooler&apos;s labels, so &quot;Label&quot; marks the
        message only inside Rooler.
      </SettingsSectionNotice>
    ) : null,
  ].filter(Boolean);

  return (
    <SettingsFormLock locked={!editable || isSaving}>
      <Form {...form}>
        <form id={formId} onSubmit={onSubmit} noValidate>
          <SettingsSection
            id="mail-security-mailbox-policy"
            title="Protection"
            description={`What happens to flagged messages in ${policy.mailbox_email}.`}
            action={
              editable ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-xl border-line bg-surface px-4"
                  disabled={isSaving || !hasMailboxChoices(rows)}
                  onClick={onResetToDefaults}
                >
                  Reset to organization defaults
                </Button>
              ) : null
            }
            notice={
              notices.length > 0 ? <div className="flex flex-col gap-2">{notices}</div> : null
            }
          >
            <FormFieldset>
              <Controller
                control={form.control}
                name="enabled"
                render={({ field }) => (
                  <SettingRow
                    label="Scan this mailbox"
                    description="Check incoming messages for phishing, dangerous links and risky files."
                    htmlFor={enabledId}
                    control={
                      <Switch
                        id={enabledId}
                        ref={field.ref}
                        size="lg"
                        checked={field.value}
                        onCheckedChange={(next) => field.onChange(Boolean(next))}
                        onBlur={field.onBlur}
                      />
                    }
                  />
                )}
              />
              {rows.map((row) => (
                <Controller
                  key={row.level}
                  control={form.control}
                  name={`levels.${row.level}`}
                  render={({ field }) => (
                    <SettingRow
                      label={MAIL_SECURITY_LEVEL_LABELS[row.level]}
                      description={`Organization default: ${mailSecurityActionLabel(row.default)}`}
                      control={
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger
                            ref={field.ref}
                            className="h-8 w-44"
                            aria-label={`${MAIL_SECURITY_LEVEL_LABELS[row.level]} messages`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {mailSecurityActionOptions(row.min).map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                                disabled={option.disabled}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      }
                    />
                  )}
                />
              ))}
            </FormFieldset>
          </SettingsSection>
        </form>
        {editable ? (
          <SettingsSaveBar
            floating
            formId={formId}
            isDirty={isDirty}
            isSaving={save.isPending}
            onDiscard={() => form.reset()}
          />
        ) : null}
      </Form>
    </SettingsFormLock>
  );
}
