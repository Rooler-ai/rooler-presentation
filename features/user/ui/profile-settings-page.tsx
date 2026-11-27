"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { Controller, useForm, useFormContext } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as RPNInput from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import { format } from "date-fns";

import { cn } from "@/shared/lib/cn";
import {
  EditTextField,
  ReportingBoundary,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Calendar } from "@/shared/ui/components/calendar";
import { Form } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Select, SelectTrigger, SelectValue } from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { Switch } from "@/shared/ui/components/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  IconCalendar,
  IconChevronDown,
  IconInfoCircle,
  IconPhone,
  IconUpload01,
  IconUser02,
} from "@/shared/ui/icons";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsPageHeader,
  SettingsSaveBar,
  SettingsSection,
} from "@/shared/ui/settings-page";

import type { Profile } from "../api/user-api";
import { profileApi } from "../api/user-api";
import { useProfileQuery, useUpdateProfileMutation } from "../hooks/use-profile-query";
import {
  profileFormSchema,
  profileFormValuesToUpdate,
  profileToFormValues,
  type ProfileFormValues,
} from "../lib/profile-form.schema";
import { syncAvatarToContext } from "../lib/sync-avatar-to-context";

type Values = ProfileFormValues;

/** The bordered 32px icon button of the settings cards. */
const iconButtonClass =
  "size-8 shrink-0 rounded-lg border border-line bg-surface p-0 text-label hover:text-primary [&_svg]:size-4";

/** Width of the right-aligned row controls (phone, date, timezone). */
const controlClass = "w-60 max-w-[50vw]";

// ─── Sections ─────────────────────────────────────────────────────────────────

function PersonalSection({ profile }: { profile: Profile }) {
  const { control } = useFormContext<Values>();
  const id = useId();
  return (
    <SettingsSection
      id="profile-personal"
      title="Personal information"
      description="Your photo, name and date of birth."
    >
      <SettingRow
        label="Photo"
        description="JPG, PNG, WebP or SVG."
        control={<AvatarUpload profile={profile} />}
      />
      <FormFieldset>
        <div className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row">
          <EditTextField control={control} name="first_name" label="First name" required />
          <EditTextField control={control} name="last_name" label="Last name" required />
        </div>
        <Controller
          control={control}
          name="date_of_birth"
          render={({ field }) => (
            <SettingRow
              label="Date of birth"
              htmlFor={`${id}-dob`}
              control={
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id={`${id}-dob`}
                      ref={field.ref}
                      type="button"
                      variant="outline"
                      className={cn(
                        controlClass,
                        "h-8 justify-start gap-2 rounded-lg border-line bg-surface px-3 text-left font-normal text-label [&_svg]:size-4",
                        !field.value && "text-label-tertiary",
                      )}
                    >
                      <IconCalendar aria-hidden />
                      {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="end">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      className="rounded-md border border-line p-2"
                      captionLayout="dropdown"
                      defaultMonth={field.value || new Date()}
                      startMonth={new Date(1900, 0)}
                      endMonth={new Date()}
                    />
                  </PopoverContent>
                </Popover>
              }
            />
          )}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

function ContactSection({ email }: { email: string }) {
  const { control } = useFormContext<Values>();
  const id = useId();
  return (
    <SettingsSection
      id="profile-contact"
      title="Contact"
      description="How people at your organization can reach you."
    >
      <SettingRow
        label="Email"
        control={
          <span className="max-w-[50vw] truncate text-sm leading-5 text-label-secondary">
            {email}
          </span>
        }
      />
      <FormFieldset>
        <Controller
          control={control}
          name="phone"
          render={({ field }) => (
            <SettingRow
              label="Phone number"
              htmlFor={`${id}-phone`}
              control={
                <PhoneNumberInput
                  id={`${id}-phone`}
                  placeholder="Enter phone number"
                  value={field.value}
                  onChange={field.onChange}
                />
              }
            />
          )}
        />
        {/* Informational second number — cleared by emptying the field. */}
        <Controller
          control={control}
          name="secondary_phone"
          render={({ field }) => (
            <SettingRow
              label="Secondary phone number"
              htmlFor={`${id}-secondary-phone`}
              control={
                <PhoneNumberInput
                  id={`${id}-secondary-phone`}
                  placeholder="Enter secondary phone number"
                  value={field.value}
                  onChange={field.onChange}
                />
              }
            />
          )}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

function PreferencesSection() {
  const { control } = useFormContext<Values>();
  const id = useId();
  return (
    <SettingsSection
      id="profile-preferences"
      title="Preferences"
      description="Your timezone and online status."
    >
      <SettingRow
        label="Timezone"
        htmlFor={`${id}-timezone`}
        badge={
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="flex cursor-help text-label-tertiary [&_svg]:size-4">
                  <IconInfoCircle aria-label="About timezones" />
                </span>
              </TooltipTrigger>
              <TooltipContent className="dark px-2 py-1 text-xs" showArrow={true}>
                Timezones are to be determined by the admin
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        }
        control={
          <Select disabled>
            <SelectTrigger
              id={`${id}-timezone`}
              className={cn(controlClass, "h-8 cursor-not-allowed bg-surface-secondary")}
            >
              <SelectValue placeholder="UTC-5 (Eastern Time)" />
            </SelectTrigger>
          </Select>
        }
      />
      <FormFieldset>
        <Controller
          control={control}
          name="is_online"
          render={({ field }) => (
            <SettingRow
              label="Show online status"
              description="Let others see when you are online and active."
              htmlFor={`${id}-online-status`}
              control={
                <Switch
                  id={`${id}-online-status`}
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

// ─── Form ─────────────────────────────────────────────────────────────────────

function ProfileSettingsForm({ profile }: { profile: Profile }) {
  const formId = useId();
  const save = useUpdateProfileMutation();
  const isSaving = save.isPending;

  const form = useForm<Values>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: profileToFormValues(profile),
    mode: "onTouched",
  });
  const { isDirty } = form.formState;

  // A background refetch re-seeds a clean form only — unsaved edits are never wiped.
  const loaded = useRef(profile);
  useEffect(() => {
    if (profile === loaded.current || isDirty) return;
    loaded.current = profile;
    form.reset(profileToFormValues(profile));
  }, [profile, isDirty, form]);

  const onSubmit = form.handleSubmit(
    async (values) => {
      try {
        const result = await save.mutateAsync(profileFormValuesToUpdate(values));
        loaded.current = result.profile;
        form.reset(profileToFormValues(result.profile));
        showSuccessToast(result.message ?? "Profile updated");
      } catch (error) {
        showApiErrorToast(error, "Could not save the profile.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  return (
    <SettingsFormLock locked={isSaving}>
      <Form {...form}>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3 pb-3">
          <ReportingBoundary name="profile-settings-personal" variant="compact">
            <PersonalSection profile={profile} />
          </ReportingBoundary>
          <ReportingBoundary name="profile-settings-contact" variant="compact">
            <ContactSection email={profile.email} />
          </ReportingBoundary>
          <ReportingBoundary name="profile-settings-preferences" variant="compact">
            <PreferencesSection />
          </ReportingBoundary>
        </form>
        <SettingsSaveBar
          formId={formId}
          isDirty={isDirty}
          isSaving={isSaving}
          onDiscard={() => form.reset()}
        />
      </Form>
    </SettingsFormLock>
  );
}

/**
 * Account settings › Profile: the signed-in user's own profile — photo (uploaded
 * at once), name, date of birth, phone numbers and online status (one form with
 * the sticky Discard / Save bar). Email and timezone are read-only.
 */
export function ProfileSettingsPage() {
  const query = useProfileQuery();

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Profile"
        description="Your name, contact details and online status."
      />
      {query.isPending ? (
        <div className="flex flex-col gap-3 pb-4" aria-busy>
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load your profile."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ProfileSettingsForm profile={query.data} />
      )}
    </div>
  );
}

// ─── Avatar upload ────────────────────────────────────────────────────────────

/** The photo and its upload button — saved on pick, independent of the form. */
function AvatarUpload({ profile }: { profile: Profile }) {
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const currentImage = previewUrl || profile.avatar_url || null;

  const handleFileSelect = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,image/svg+xml";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onloadend = () => setPreviewUrl(reader.result as string);
      reader.readAsDataURL(file);

      setUploading(true);
      try {
        const result = await profileApi.uploadAvatar(file);
        syncAvatarToContext(result.profile.avatar_url);
        showSuccessToast(result.message ?? "Avatar uploaded");
      } catch (error: unknown) {
        setPreviewUrl(null);
        showApiErrorToast(error, "Could not upload the photo.");
      } finally {
        setUploading(false);
      }
    };
    input.click();
  };

  return (
    <>
      <span className="flex size-12 items-center justify-center overflow-hidden rounded-full border border-line bg-surface-secondary text-label-tertiary [&_svg]:size-5">
        {currentImage ? (
          <Image
            src={currentImage}
            className="size-full object-cover"
            width={48}
            height={48}
            alt="Profile image"
            unoptimized
          />
        ) : (
          <IconUser02 aria-hidden />
        )}
      </span>
      <Button
        type="button"
        variant="ghost"
        className={iconButtonClass}
        onClick={handleFileSelect}
        disabled={uploading}
        aria-label="Change profile picture"
      >
        {uploading ? <Spinner className="size-4" /> : <IconUpload01 aria-hidden />}
      </Button>
    </>
  );
}

// ─── Phone input ──────────────────────────────────────────────────────────────

/** International phone number with a country picker (E.164 value; "" when empty). */
function PhoneNumberInput({
  id,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div dir="ltr" className={controlClass}>
      <RPNInput.default
        className="flex h-8 rounded-lg"
        international
        flagComponent={FlagComponent}
        countrySelectComponent={CountrySelect}
        inputComponent={PhoneInput}
        id={id}
        placeholder={placeholder}
        value={value}
        onChange={(newValue) => onChange(newValue ?? "")}
      />
    </div>
  );
}

const PhoneInput = ({ className, ...props }: React.ComponentProps<"input">) => (
  <Input
    data-slot="phone-input"
    className={cn(
      "-ms-px h-8 min-w-0 rounded-s-none rounded-e-lg border-line bg-surface shadow-none focus-visible:z-10",
      className,
    )}
    {...props}
  />
);
PhoneInput.displayName = "PhoneInput";

type CountrySelectProps = {
  disabled?: boolean;
  value: RPNInput.Country;
  onChange: (value: RPNInput.Country) => void;
  options: { label: string; value: RPNInput.Country | undefined }[];
};

const CountrySelect = ({ disabled, value, onChange, options }: CountrySelectProps) => {
  const handleSelect = (event: React.ChangeEvent<HTMLSelectElement>) =>
    onChange(event.target.value as RPNInput.Country);

  return (
    <div className="relative inline-flex items-center self-stretch rounded-s-lg border border-line bg-surface ps-2.5 pe-1.5 text-label-secondary transition-[color,box-shadow] outline-none focus-within:z-10 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 hover:bg-surface-secondary hover:text-label has-disabled:pointer-events-none has-disabled:opacity-50">
      <div className="inline-flex items-center gap-1" aria-hidden="true">
        <FlagComponent country={value} countryName={value} aria-hidden="true" />
        <IconChevronDown className="size-4 text-label-tertiary" aria-hidden />
      </div>
      <select
        disabled={disabled}
        value={value}
        onChange={handleSelect}
        className="absolute inset-0 text-sm opacity-0"
        aria-label="Select country"
      >
        <option key="default" value="">
          Select a country
        </option>
        {options
          .filter((x) => x.value)
          .map((option, i) => (
            <option key={option.value ?? `empty-${i}`} value={option.value}>
              {option.label} {option.value && `+${RPNInput.getCountryCallingCode(option.value)}`}
            </option>
          ))}
      </select>
    </div>
  );
};

const FlagComponent = ({ country, countryName }: RPNInput.FlagProps) => {
  const Flag = flags[country];
  return (
    <span className="w-5 overflow-hidden rounded-sm">
      {Flag ? <Flag title={countryName} /> : <IconPhone className="size-4" aria-hidden />}
    </span>
  );
};
