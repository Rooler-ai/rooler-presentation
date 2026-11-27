"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useMemo, useRef } from "react";
import { Controller, useForm, useFormContext, useWatch, type Resolver } from "react-hook-form";

import { ANNOUNCEMENT_WIDTHS, isKnownTemplateKey } from "@/entities/announcement";
import type { OrganizationAnnouncementRead } from "@/shared/api/generated/models";
import { isNotFoundError } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DateTimeField,
  EditTextareaField,
  EditTextField,
  ScopedLink,
  SegmentedControl,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Switch } from "@/shared/ui/components/switch";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconArrowLeft, IconInfoCircle } from "@/shared/ui/icons";
import {
  digitsOnly,
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsPageHeader,
  SettingsPillInput,
  SettingsSaveBar,
  SettingsSection,
  SettingsSectionNotice,
  useSettingsFormLocked,
} from "@/shared/ui/settings-page";

import {
  useAnnouncementTemplatesQuery,
  useCreateAnnouncementMutation,
  useManagedAnnouncementQuery,
  useUpdateAnnouncementMutation,
} from "../hooks/use-announcement-authoring";
import { announcementFieldError } from "../model/api-errors";
import {
  announcementFormToUpdate,
  announcementFormToWrite,
  announcementToFormValues,
  buildAnnouncementFormSchema,
  newAnnouncementFormValues,
  type AnnouncementFormValues,
} from "../model/announcement-form";
import {
  PLACEMENT_LABELS,
  REPEAT_OPTIONS,
  TEMPLATE_KEY_LABELS,
  templateKeyLabel,
} from "../model/labels";
import { ANNOUNCEMENTS_LIST_PATH } from "../model/routes";
import {
  findTemplateKind,
  parseTemplateCatalog,
  placementForKind,
  type TemplateKind,
} from "../model/template-catalog";
import { AnnouncementPreview } from "./announcement-preview";
import { AnnouncementStatusChip } from "./announcement-status-chip";
import { AudienceFields } from "./audience-field";
import { AnnouncementImageField } from "./image-field";

type Values = AnnouncementFormValues;

const fieldsClass = "flex flex-col gap-2 px-3 py-2.5";

/** A preview wider than this (px) does not fit beside the form and gets its own row. */
const WIDE_PREVIEW_THRESHOLD = 640;

// ---------------------------------------------------------------------------
// Content

function TemplatePicker({ kinds }: { kinds: readonly TemplateKind[] }) {
  const form = useFormContext<Values>();
  const current = useWatch({ control: form.control, name: "template_key" });
  const error = form.formState.errors.template_key?.message;
  return (
    <SettingRow label="Template" description="The layout of the card." error={error}>
      <div role="radiogroup" aria-label="Template" className="grid gap-2 sm:grid-cols-3">
        {kinds.map((kind) => {
          const selected = kind.key === current;
          return (
            <button
              key={kind.key}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                form.setValue("template_key", kind.key, { shouldDirty: true });
                form.setValue("placement", placementForKind(kind, form.getValues("placement")), {
                  shouldDirty: true,
                });
                form.clearErrors(["template_key", "placement", "image_url"]);
              }}
              className={cn(
                "flex flex-col gap-0.5 rounded-xl border bg-surface p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-60",
                selected
                  ? "border-primary ring-1 ring-primary"
                  : "border-line hover:bg-surface-secondary",
              )}
            >
              <span className="text-sm leading-5 font-medium text-label">
                {templateKeyLabel(kind.key)}
              </span>
              <span className="text-xs leading-[18px] text-label-secondary">
                {TEMPLATE_KEY_LABELS[kind.key]?.description ??
                  kind.placements.map((placement) => PLACEMENT_LABELS[placement].label).join(", ")}
              </span>
            </button>
          );
        })}
      </div>
    </SettingRow>
  );
}

function PlacementRow({ kind }: { kind: TemplateKind | null }) {
  const form = useFormContext<Values>();
  const placement = useWatch({ control: form.control, name: "placement" });
  const options = (kind?.placements ?? []).map((value) => ({
    value,
    label: PLACEMENT_LABELS[value].label,
  }));
  return (
    <SettingRow
      label="Where it shows"
      description={
        placement ? PLACEMENT_LABELS[placement].description : "Pick a place for the card."
      }
      error={form.formState.errors.placement?.message}
      control={
        options.length > 0 ? (
          <SegmentedControl
            value={placement}
            onValueChange={(next) =>
              form.setValue("placement", next, { shouldDirty: true, shouldValidate: true })
            }
            options={options}
            ariaLabel="Where it shows"
          />
        ) : null
      }
    />
  );
}

function ContentSection({ kinds }: { kinds: readonly TemplateKind[] }) {
  const form = useFormContext<Values>();
  const key = useWatch({ control: form.control, name: "template_key" });
  const kind = findTemplateKind(kinds, key);
  const fields = kind?.fields ?? {};
  const locked = useSettingsFormLocked();
  const limit = (max: number | null | undefined) => (max ? ` (up to ${max})` : "");

  return (
    <SettingsSection
      id="announcement-content"
      title="Content"
      description="Plain text, shown as you write it. Line breaks are kept."
    >
      <FormFieldset>
        <div className={fieldsClass}>
          <EditTextField control={form.control} name="name" label="Name" required />
          <p className="px-1 text-xs leading-4 text-label-secondary">
            Only you and other admins see the name — it is how the announcement is listed here.
          </p>
        </div>
        <TemplatePicker kinds={kinds} />
        <PlacementRow kind={kind} />
        <div className={fieldsClass}>
          <EditTextField
            control={form.control}
            name="title"
            label={`Title${limit(fields.title?.maxLength)}`}
            required
          />
          {fields.body ? (
            <EditTextareaField
              control={form.control}
              name="body"
              label={`Text${limit(fields.body.maxLength)}`}
              placeholder="What your people should know"
            />
          ) : null}
        </div>
        {fields.image_url ? (
          <Controller
            control={form.control}
            name="image_url"
            render={({ field, fieldState }) => (
              <SettingRow label="Image" description="Shown with the text.">
                <AnnouncementImageField
                  value={field.value}
                  onChange={(url) => {
                    field.onChange(url);
                    if (url) form.clearErrors("image_url");
                  }}
                  error={fieldState.error?.message}
                  disabled={locked}
                />
              </SettingRow>
            )}
          />
        ) : null}
        {fields.primary_action ? (
          <div className={fieldsClass}>
            <div className="flex flex-col gap-2 sm:flex-row">
              <EditTextField
                control={form.control}
                name="action_label"
                label={`Button text${limit(fields.primary_action.maxLength)}`}
                required={fields.primary_action.required}
              />
              <EditTextField
                control={form.control}
                name="action_href"
                label="Button link"
                placeholder="/loads or https://…"
                required={fields.primary_action.required}
              />
            </div>
            <p className="px-1 text-xs leading-4 text-label-secondary">
              Optional. A page of the app (starting with /) or an https:// link.
            </p>
          </div>
        ) : null}
        {fields.dismiss_label ? (
          <div className={fieldsClass}>
            <EditTextField
              control={form.control}
              name="dismiss_label"
              label={`Close button text${limit(fields.dismiss_label.maxLength)}`}
              placeholder="Left empty, the app's own"
            />
          </div>
        ) : null}
      </FormFieldset>
    </SettingsSection>
  );
}

// ---------------------------------------------------------------------------
// Schedule

function DateRow({
  name,
  label,
  description,
}: {
  name: "starts_at" | "ends_at";
  label: string;
  description: string;
}) {
  const { control } = useFormContext<Values>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SettingRow label={label} description={description} error={fieldState.error?.message}>
          <DateTimeField value={field.value} onChange={field.onChange} className="max-w-[360px]" />
        </SettingRow>
      )}
    />
  );
}

function CountRow({
  name,
  label,
  description,
  suffix,
  placeholder,
}: {
  name: "snooze_hours" | "max_impressions";
  label: string;
  description: string;
  suffix: string;
  placeholder?: string;
}) {
  const { control } = useFormContext<Values>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SettingRow
          label={label}
          description={description}
          error={fieldState.error?.message}
          control={
            <SettingsPillInput
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              sanitize={digitsOnly}
              inputMode="numeric"
              suffix={suffix}
              placeholder={placeholder}
              invalid={Boolean(fieldState.error)}
              inputClassName="w-16"
              aria-label={label}
            />
          }
        />
      )}
    />
  );
}

function SwitchRow({
  name,
  label,
  description,
  disabledReason,
}: {
  name: "reshow_on_update" | "requires_acknowledgement";
  label: string;
  description: string;
  /** Off and locked, with this line in place of the description. */
  disabledReason?: string | null;
}) {
  const { control } = useFormContext<Values>();
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SettingRow
          label={label}
          description={disabledReason ?? description}
          htmlFor={id}
          error={fieldState.error?.message}
          control={
            <Switch
              id={id}
              ref={field.ref}
              size="lg"
              checked={Boolean(field.value)}
              disabled={Boolean(disabledReason) && !field.value}
              onCheckedChange={(next) => field.onChange(Boolean(next))}
              onBlur={field.onBlur}
            />
          }
        />
      )}
    />
  );
}

function ScheduleSection() {
  const form = useFormContext<Values>();
  const repeat = useWatch({ control: form.control, name: "repeat" });
  const cap = useWatch({ control: form.control, name: "max_impressions" });
  const acknowledgementBlocked =
    repeat === "once"
      ? "Not with “Once” — it would end before anyone acknowledges it."
      : cap.trim()
        ? "Not with a show limit — clear “Show at most” to ask for one."
        : null;
  const repeatOption = REPEAT_OPTIONS.find((option) => option.value === repeat);

  return (
    <SettingsSection
      id="announcement-schedule"
      title="Schedule"
      description="When it is live and how often the same person sees it. Times are in your own time zone."
    >
      <FormFieldset>
        <DateRow
          name="starts_at"
          label="Starts"
          description="Left empty, it starts when you publish it."
        />
        <DateRow name="ends_at" label="Ends" description="Left empty, it runs until withdrawn." />
        <Controller
          control={form.control}
          name="repeat"
          render={({ field, fieldState }) => (
            <SettingRow
              label="Repeat"
              description={repeatOption?.description}
              error={fieldState.error?.message}
              control={
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger ref={field.ref} className="h-8 w-48" aria-label="Repeat">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REPEAT_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            />
          )}
        />
        {repeat !== "once" ? (
          <CountRow
            name="snooze_hours"
            label="Pause between showings"
            description="After it is shown, it waits this long before showing again. 0 = no pause."
            suffix="hours"
            placeholder="0"
          />
        ) : null}
        <CountRow
          name="max_impressions"
          label="Show at most"
          description="A limit on how many times each person sees it. Empty = no limit."
          suffix="times"
        />
        <SwitchRow
          name="reshow_on_update"
          label="Show again after an edit"
          description="People who closed it see it again when you change its content."
        />
        <SwitchRow
          name="requires_acknowledgement"
          label="Ask for an acknowledgement"
          description="It keeps coming back until the person presses “I acknowledge”. You see who has."
          disabledReason={acknowledgementBlocked}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

// ---------------------------------------------------------------------------
// The page

function EditorForm({
  kinds,
  announcement,
}: {
  kinds: readonly TemplateKind[];
  announcement: OrganizationAnnouncementRead | null;
}) {
  const formId = useId();
  const router = useScopedRouter();
  const canManage = useCan(PERMISSIONS.ANNOUNCEMENT_MANAGE);
  const create = useCreateAnnouncementMutation();
  const update = useUpdateAnnouncementMutation();
  const isSaving = create.isPending || update.isPending;

  const schema = useMemo(() => buildAnnouncementFormSchema(kinds), [kinds]);
  const initialValues = useMemo(
    () =>
      announcement ? announcementToFormValues(announcement) : newAnnouncementFormValues(kinds),
    [announcement, kinds],
  );
  const form = useForm<Values>({
    resolver: zodResolver(schema) as unknown as Resolver<Values>,
    defaultValues: initialValues,
    mode: "onTouched",
  });
  const { isDirty } = form.formState;

  // A background refetch re-seeds a clean form only — unsaved edits are never wiped.
  const loaded = useRef(announcement);
  useEffect(() => {
    if (announcement === loaded.current || isDirty) return;
    loaded.current = announcement;
    form.reset(initialValues);
  }, [announcement, initialValues, isDirty, form]);

  const placeError = (error: unknown, fallback: string) => {
    const fieldError = announcementFieldError(error);
    // A field whose row is not on screen gets the toast instead (it would go unseen).
    const hidden =
      fieldError &&
      ((fieldError.field === "audience_uuids" &&
        form.getValues("audience_kind") === "organization") ||
        (fieldError.field === "snooze_hours" && form.getValues("repeat") === "once"));
    if (fieldError && !hidden) {
      form.setError(fieldError.field, { message: fieldError.message }, { shouldFocus: true });
      return;
    }
    showApiErrorToast(error, fallback);
  };

  const onSubmit = form.handleSubmit(
    async (values) => {
      if (!announcement) {
        try {
          await create.mutateAsync(announcementFormToWrite(values, kinds));
          showSuccessToast("Draft saved. Publish it from the list when it's ready.");
          form.reset(values);
          router.push(ANNOUNCEMENTS_LIST_PATH);
        } catch (error) {
          placeError(error, "Couldn't create the announcement.");
        }
        return;
      }
      const body = announcementFormToUpdate(values, announcement, kinds);
      if (Object.keys(body).length === 0) {
        form.reset(values);
        return;
      }
      try {
        const saved = await update.mutateAsync({ announcementUuid: announcement.uuid, body });
        loaded.current = saved;
        form.reset(announcementToFormValues(saved));
        showSuccessToast(
          saved.status === "published"
            ? "Saved. Your people see the change the next time it shows."
            : "Announcement saved.",
        );
      } catch (error) {
        placeError(error, "Couldn't save the announcement.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  // A side-image modal is wider than a column beside the form: its preview takes the full
  // width above it, so it draws side by side as it does live (the card's 576px container query).
  const watchedKey = useWatch({ control: form.control, name: "template_key" });
  const watchedPlacement = useWatch({ control: form.control, name: "placement" });
  const widePreview =
    watchedPlacement === "modal" &&
    isKnownTemplateKey(watchedKey) &&
    ANNOUNCEMENT_WIDTHS.modal[watchedKey] > WIDE_PREVIEW_THRESHOLD;
  const preview = (
    <div className={cn("min-w-0", !widePreview && "xl:sticky xl:top-4")}>
      <ReportingBoundary name="announcement-editor-preview" variant="compact">
        <AnnouncementPreview kinds={kinds} />
      </ReportingBoundary>
    </div>
  );

  return (
    <SettingsFormLock locked={!canManage || isSaving}>
      <Form {...form}>
        <div
          className={cn(
            "grid items-start gap-3 pb-3",
            widePreview ? "grid-cols-1" : "xl:grid-cols-[minmax(0,560px)_minmax(0,1fr)]",
          )}
        >
          {widePreview ? preview : null}
          <form id={formId} onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-3">
            <ReportingBoundary name="announcement-editor-content" variant="compact">
              <ContentSection kinds={kinds} />
            </ReportingBoundary>
            <ReportingBoundary name="announcement-editor-audience" variant="compact">
              <SettingsSection
                id="announcement-audience"
                title="Audience"
                description="Who it is for, inside your organization."
              >
                <FormFieldset>
                  <AudienceFields disabled={!canManage || isSaving} />
                </FormFieldset>
              </SettingsSection>
            </ReportingBoundary>
            <ReportingBoundary name="announcement-editor-schedule" variant="compact">
              <ScheduleSection />
            </ReportingBoundary>
          </form>
          {widePreview ? null : preview}
        </div>
        {canManage ? (
          <SettingsSaveBar
            formId={formId}
            isDirty={isDirty || !announcement}
            isSaving={isSaving}
            saveLabel={announcement ? "Save changes" : "Save draft"}
            discardLabel={announcement ? "Discard" : "Cancel"}
            onDiscard={() =>
              announcement ? form.reset(initialValues) : router.push(ANNOUNCEMENTS_LIST_PATH)
            }
          />
        ) : null}
      </Form>
    </SettingsFormLock>
  );
}

const BackLink = () => (
  <ScopedLink
    href={ANNOUNCEMENTS_LIST_PATH}
    className="inline-flex items-center gap-1.5 self-start text-sm leading-5 text-label-secondary hover:text-label"
  >
    <IconArrowLeft aria-hidden className="size-4" />
    Announcements
  </ScopedLink>
);

const LoadingBody = () => (
  <div className="flex flex-col gap-3" aria-busy>
    <Skeleton className="h-64 rounded-2xl" />
    <Skeleton className="h-40 rounded-2xl" />
  </div>
);

/**
 * Administration › General › Announcements › New / an announcement: the
 * template form (content from the catalog, audience with its live size,
 * schedule) beside the live preview; saved with the sticky bar (create = a
 * draft; edit sends only what changed). Read-only without `announcement:manage`.
 */
export function AnnouncementEditorPage({ announcementUuid }: { announcementUuid?: string }) {
  const templates = useAnnouncementTemplatesQuery();
  const detail = useManagedAnnouncementQuery(announcementUuid);
  const kinds = useMemo(() => parseTemplateCatalog(templates.data), [templates.data]);
  const announcement = detail.data ?? null;
  const isNew = !announcementUuid;

  const header = (
    <SettingsPageHeader
      title={
        <span className="flex items-center gap-2">
          {isNew ? "New announcement" : (announcement?.name ?? "Announcement")}
          {announcement ? <AnnouncementStatusChip status={announcement.status} /> : null}
        </span>
      }
      description={
        isNew
          ? "Saved as a draft. Nobody sees it until you publish it."
          : "Changes to a published announcement reach its audience the next time it shows."
      }
    />
  );

  let body: React.ReactNode;
  if (templates.isPending || (!isNew && detail.isPending)) body = <LoadingBody />;
  else if (!isNew && detail.isError) {
    body = (
      <CompactErrorFallback
        message={
          isNotFoundError(detail.error)
            ? "This announcement doesn't exist or was archived."
            : "Couldn't load the announcement."
        }
        onRetry={isNotFoundError(detail.error) ? undefined : () => void detail.refetch()}
      />
    );
  } else if (templates.isError) {
    body = (
      <CompactErrorFallback
        message="Couldn't load the templates."
        onRetry={() => void templates.refetch()}
      />
    );
  } else if (announcement && announcement.surface !== "web") {
    body = (
      <SettingsSectionNotice icon={<IconInfoCircle aria-hidden />}>
        This announcement is for the driver app, which this page can&apos;t edit yet.
      </SettingsSectionNotice>
    );
  } else {
    body = (
      <EditorForm key={announcement?.uuid ?? "new"} kinds={kinds} announcement={announcement} />
    );
  }

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <BackLink />
      {header}
      {body}
    </div>
  );
}
