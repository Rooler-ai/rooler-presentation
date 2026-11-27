"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { Controller, useForm, useFormContext, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  MAIL_SECURITY_ACTION_LABELS,
  MAIL_SECURITY_ACTIONS,
  MAIL_SECURITY_BLOCK_DESTINATION_LABELS,
  MAIL_SECURITY_DOMAIN_MODE_LABELS,
  MailSecurityLevelBadge,
  isActionBelowMin,
  type MailSecurityOrgPolicyWrite,
  toOrgPolicyUpdate,
  useUpdateOrgPolicyMutation,
  type MailSecurityAction,
} from "@/entities/mail-security";
import type { MailSecurityOrgPolicyRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ChipsInput, SegmentedControl, showSuccessToast } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconInfoCircle } from "@/shared/ui/icons";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsSaveBar,
  SettingsSection,
  SettingsSectionNotice,
  useSettingsFormLocked,
} from "@/shared/ui/settings-page";

import {
  BLOCK_DESTINATION_VALUES,
  DOMAIN_MODE_HINTS,
  DOMAIN_MODE_VALUES,
  ORG_POLICY_LEVELS,
  SCAN_MODE_HINTS,
  SCAN_MODE_OPTION_LABELS,
  SCAN_MODE_VALUES,
  normalizeExtension,
  normalizeExtensions,
  orgPolicyFormSchema,
  orgPolicyFormValuesToUpdate,
  orgPolicyToFormValues,
  type OrgPolicyFormValues,
  type OrgPolicyLevel,
} from "../../lib/org-policy-form";

type Values = OrgPolicyFormValues;

const ALWAYS_RISKY_NOTE =
  "Some file types are always treated as risky, whatever this list says: web pages (html), images that can run code (svg), disk images (iso), programs (exe), scripts (js) and Office files with macros, among others.";

type Option = { value: string; label: string; disabled?: boolean };

function PolicySelect({
  value,
  onChange,
  options,
  ariaLabel,
  className = "h-8 w-44",
  placeholder = "Not set",
}: {
  value: string;
  onChange: (value: string) => void;
  options: readonly Option[];
  ariaLabel: string;
  className?: string;
  placeholder?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={className} aria-label={ariaLabel}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const actionOptions = (isDisabled: (action: MailSecurityAction) => boolean): Option[] =>
  MAIL_SECURITY_ACTIONS.map((action) => ({
    value: action,
    label: MAIL_SECURITY_ACTION_LABELS[action],
    disabled: isDisabled(action),
  }));

/** One level's Default + Minimum. A default milder than the minimum, or a minimum stricter than the default, is not offered. */
function LevelRow({ level }: { level: OrgPolicyLevel }) {
  const { control, formState, trigger } = useFormContext<Values>();
  const rule = useWatch({ control, name: `level_actions.${level}` });
  const minError = formState.errors.level_actions?.[level]?.min?.message;
  const revalidate = () => {
    if (formState.isSubmitted) void trigger(`level_actions.${level}.min`);
  };

  return (
    <SettingRow
      label={<MailSecurityLevelBadge level={level} />}
      error={minError}
      control={
        <div className="flex flex-wrap items-center gap-3">
          <Controller
            control={control}
            name={`level_actions.${level}.default`}
            render={({ field }) => (
              <div className="flex items-center gap-2 text-xs text-label-secondary">
                Default
                <PolicySelect
                  value={field.value}
                  onChange={(next) => {
                    field.onChange(next);
                    revalidate();
                  }}
                  ariaLabel={`Default action for ${level} mail`}
                  options={actionOptions((action) => isActionBelowMin(action, rule.min))}
                />
              </div>
            )}
          />
          <Controller
            control={control}
            name={`level_actions.${level}.min`}
            render={({ field }) => (
              <div className="flex items-center gap-2 text-xs text-label-secondary">
                Minimum
                <PolicySelect
                  value={field.value}
                  onChange={(next) => {
                    field.onChange(next);
                    revalidate();
                  }}
                  ariaLabel={`Minimum action for ${level} mail`}
                  options={actionOptions((action) => isActionBelowMin(rule.default, action))}
                />
              </div>
            )}
          />
        </div>
      }
    />
  );
}

function LevelActionsSection() {
  const { control } = useFormContext<Values>();
  const overrideId = useId();
  return (
    <SettingsSection
      id="mail-security-org-levels"
      title="Actions by level"
      description="What happens to flagged mail by default, and the mildest action anyone may pick for their own mailbox."
    >
      <FormFieldset>
        {ORG_POLICY_LEVELS.map((level) => (
          <LevelRow key={level} level={level} />
        ))}
        <Controller
          control={control}
          name="allow_user_override"
          render={({ field }) => (
            <SettingRow
              label="Let people change their own mailbox"
              description="Each person can pick a different action for their mailbox, never milder than the minimum."
              htmlFor={overrideId}
              control={
                <Switch
                  id={overrideId}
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
      </FormFieldset>
    </SettingsSection>
  );
}

function SendersSection() {
  const { control } = useFormContext<Values>();
  return (
    <SettingsSection
      id="mail-security-org-domains"
      title="Unknown domains"
      description="How mail from a domain your organization hasn't dealt with before is treated."
    >
      <FormFieldset>
        <Controller
          control={control}
          name="domain_mode"
          render={({ field }) => (
            <SettingRow
              label="Unknown domains"
              description={
                field.value ? DOMAIN_MODE_HINTS[field.value] : "Keeps the current setting."
              }
              control={
                <PolicySelect
                  value={field.value}
                  onChange={field.onChange}
                  ariaLabel="Unknown domains"
                  className="h-8 w-64"
                  options={DOMAIN_MODE_VALUES.map((mode) => ({
                    value: mode,
                    label: MAIL_SECURITY_DOMAIN_MODE_LABELS[mode],
                  }))}
                />
              }
            />
          )}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

function ExtensionsInput() {
  const { control } = useFormContext<Values>();
  const locked = useSettingsFormLocked();
  return (
    <Controller
      control={control}
      name="allowed_extensions"
      render={({ field }) => (
        <ChipsInput
          tags={field.value.map((text) => ({ id: text, text }))}
          onChange={(tags) => field.onChange(normalizeExtensions(tags.map((tag) => tag.text)))}
          validateTag={(text) => normalizeExtension(text) !== ""}
          addOnBlur
          placeholder="Add a file type, e.g. pdf"
          disabled={locked}
          inputProps={{ "aria-label": "Allowed file types" }}
        />
      )}
    />
  );
}

function AttachmentsSection() {
  const { control } = useFormContext<Values>();
  return (
    <SettingsSection
      id="mail-security-org-attachments"
      title="Attachments"
      description="The file types your organization expects to receive."
    >
      <FormFieldset>
        <SettingRow
          label="Allowed file types"
          description="Attachments of these types are not flagged for their type alone."
        >
          <ExtensionsInput />
          <p className="flex items-start gap-2 text-xs leading-[18px] text-label-secondary">
            <IconInfoCircle className="size-4 shrink-0 text-label-tertiary" />
            {ALWAYS_RISKY_NOTE}
          </p>
        </SettingRow>
        <Controller
          control={control}
          name="file_action"
          render={({ field }) => (
            <SettingRow
              label="Other file types"
              description="What happens to a message with an attachment outside the list."
              control={
                <PolicySelect
                  value={field.value}
                  onChange={field.onChange}
                  ariaLabel="Action for attachments outside the list"
                  options={actionOptions(() => false)}
                />
              }
            />
          )}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

function HandlingSection() {
  const { control } = useFormContext<Values>();
  const llmId = useId();
  return (
    <SettingsSection
      id="mail-security-org-handling"
      title="Handling"
      description="Where blocked mail goes and how messages are analysed."
    >
      <FormFieldset>
        <Controller
          control={control}
          name="block_destination"
          render={({ field }) => (
            <SettingRow
              label="Blocked mail goes to"
              description="The folder a blocked message is moved to in the mailbox."
              control={
                <PolicySelect
                  value={field.value}
                  onChange={field.onChange}
                  ariaLabel="Blocked mail goes to"
                  options={BLOCK_DESTINATION_VALUES.map((destination) => ({
                    value: destination,
                    label: MAIL_SECURITY_BLOCK_DESTINATION_LABELS[destination],
                  }))}
                />
              }
            />
          )}
        />
        <Controller
          control={control}
          name="llm_enabled"
          render={({ field }) => (
            <SettingRow
              label="AI analysis"
              description="Let AI read suspicious messages to spot phishing and payment fraud that rules alone miss."
              htmlFor={llmId}
              control={
                <Switch
                  id={llmId}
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
      </FormFieldset>
    </SettingsSection>
  );
}

/** The on / off switch (`scan_mode`) — the org admin's; applies to the next incoming email. */
function ScanModeSection() {
  const { control } = useFormContext<Values>();
  return (
    <SettingsSection
      id="mail-security-org-scan-mode"
      title="Mail security"
      description="Turn scanning of incoming mail on or off for the whole organization. A change applies to the next email that arrives."
    >
      <FormFieldset>
        <Controller
          control={control}
          name="scan_mode"
          render={({ field }) => (
            <SettingRow
              label="Scanning"
              description={
                field.value ? SCAN_MODE_HINTS[field.value] : "Keeps the current setting."
              }
              control={
                <SegmentedControl
                  size="sm"
                  ariaLabel="Mail security scanning"
                  value={field.value}
                  onValueChange={field.onChange}
                  options={SCAN_MODE_VALUES.map((mode) => ({
                    value: mode,
                    label: SCAN_MODE_OPTION_LABELS[mode],
                  }))}
                />
              }
            />
          )}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

const SECTIONS = [
  { name: "mail-security-org-scan-mode", Section: ScanModeSection },
  { name: "mail-security-org-levels", Section: LevelActionsSection },
  { name: "mail-security-org-domains", Section: SendersSection },
  { name: "mail-security-org-attachments", Section: AttachmentsSection },
  { name: "mail-security-org-handling", Section: HandlingSection },
] as const;

/** The GET → form values (via `toOrgPolicyUpdate`), `null` when `level_actions` can't be narrowed. */
const policyToFormValues = (policy: MailSecurityOrgPolicyRead): Values | null => {
  const body = toOrgPolicyUpdate(policy);
  return body ? orgPolicyToFormValues(body) : null;
};

function OrgPolicyFormBody({
  policy,
  initialValues,
}: {
  policy: MailSecurityOrgPolicyRead;
  initialValues: Values;
}) {
  const formId = useId();
  const canManage = useCan(PERMISSIONS.MAIL_SECURITY_MANAGE);
  const save = useUpdateOrgPolicyMutation();
  const isSaving = save.isPending;

  const form = useForm<Values>({
    resolver: zodResolver(orgPolicyFormSchema),
    defaultValues: initialValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { isDirty } = form.formState;

  // A background refetch re-seeds a clean form only — unsaved edits are never wiped.
  const loaded = useRef(policy);
  useEffect(() => {
    if (policy === loaded.current || isDirty) return;
    loaded.current = policy;
    form.reset(initialValues);
  }, [policy, initialValues, isDirty, form]);

  const onSubmit = form.handleSubmit((values) => {
    // Errors toast in the hook (422 = a minimum stricter than its default).
    const body: MailSecurityOrgPolicyWrite = orgPolicyFormValuesToUpdate(values);
    save.mutate(body, {
      onSuccess: (updated) => {
        loaded.current = updated;
        form.reset(policyToFormValues(updated) ?? values);
        showSuccessToast("Mail security policy saved.");
      },
    });
  });

  return (
    <SettingsFormLock locked={!canManage || isSaving}>
      <Form {...form}>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          {SECTIONS.map(({ name, Section }) => (
            <ReportingBoundary key={name} name={name} variant="compact">
              <Section />
            </ReportingBoundary>
          ))}
        </form>
        {canManage ? (
          <SettingsSaveBar
            floating
            formId={formId}
            isDirty={isDirty}
            isSaving={isSaving}
            onDiscard={() => form.reset()}
          />
        ) : null}
      </Form>
    </SettingsFormLock>
  );
}

/**
 * The organization's mail security policy (`GET`/`PUT /mail-security/policy`):
 * the on / off switch (`scan_mode`: Off / Trial / On), the per-level default and minimum actions, whether
 * people may override them, unknown-domain handling, allowed attachment
 * types, where blocked mail goes and AI analysis. Editable with
 * `mail_security:manage`, read-only otherwise; saved with the floating
 * Discard / Save card (a table follows the form on this tab). Seeded only from
 * a GET that narrows to a valid PUT body — never from invented defaults.
 */
export function OrgPolicyForm({ policy }: { policy: MailSecurityOrgPolicyRead }) {
  const initialValues = useMemo(() => policyToFormValues(policy), [policy]);

  return initialValues ? (
    <OrgPolicyFormBody policy={policy} initialValues={initialValues} />
  ) : (
    <SettingsSectionNotice icon={<IconInfoCircle className="text-label-tertiary" />}>
      This policy has settings this version of Rooler can&apos;t edit. Reload the page to get the
      latest version.
    </SettingsSectionNotice>
  );
}
