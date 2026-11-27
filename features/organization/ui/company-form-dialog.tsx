"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { IconImage01 } from "@/shared/ui/icons";
import {
  FloatingLabel,
  floatingFieldInputClassName,
  showApiErrorToast,
  showSuccessToast,
  FormModal,
  ScopedLink,
} from "@/shared/ui";

import type { CompanyRead } from "../api/organization-api";
import {
  useCreateCompanyMutation,
  useUpdateCompanyMutation,
} from "../hooks/use-organization-mutations";
import {
  companyFormSchema,
  companyFormValuesToCreate,
  companyFormValuesToUpdate,
  companyToFormValues,
  emptyCompanyFormValues,
  type CompanyFormValues,
} from "../model/organization-forms";

type CompanyFieldName = keyof CompanyFormValues;

const TEXT_FIELDS: { name: CompanyFieldName; label: string; type?: string }[] = [
  { name: "name", label: "Company name" },
  { name: "email", label: "Email", type: "email" },
  { name: "phone", label: "Phone number", type: "tel" },
  { name: "website", label: "Website" },
  // IANA name (America/New_York); validated server-side, 422 message lands
  // in the toast. Empty = keep the current value (the column can't be null).
  { name: "timezone", label: "Time zone" },
];

export type CompanyFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationUuid: string;
  /** Present = edit mode (PATCH); absent = "Add company" (POST). */
  company?: CompanyRead | null;
};

/**
 * Add/Edit company modal (Figma 3608:67631). The logo is staged locally and
 * uploaded after the create/update succeeds (the endpoint needs a uuid).
 */
export const CompanyFormDialog = ({
  open,
  onOpenChange,
  organizationUuid,
  company,
}: CompanyFormDialogProps) => {
  const isEdit = Boolean(company);
  const createMutation = useCreateCompanyMutation();
  const updateMutation = useUpdateCompanyMutation(company?.uuid ?? "");
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema) as unknown as Resolver<CompanyFormValues>,
    defaultValues: emptyCompanyFormValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (!open) return;
    form.reset(company ? companyToFormValues(company) : emptyCompanyFormValues);
    setLogoFile(null);
    setLogoPreview(null);
  }, [open, company, form]);

  // Object URLs leak without a revoke — the cleanup releases the previous
  // preview on replacement and the current one on unmount.
  useEffect(
    () => () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    },
    [logoPreview],
  );

  const handleLogoPick = (file: File | undefined) => {
    if (!file) return;
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const onSubmit = async (values: CompanyFormValues) => {
    try {
      const result = isEdit
        ? await updateMutation.mutateAsync({
            data: companyFormValuesToUpdate(values),
            logo: logoFile,
          })
        : await createMutation.mutateAsync({
            data: companyFormValuesToCreate(values, organizationUuid),
            logo: logoFile,
          });
      // The scalar write landed either way — a failed logo upload is a
      // partial success, not a reason to keep the dialog open for a resubmit.
      if (result.logoError) {
        showApiErrorToast(
          result.logoError,
          `Company ${isEdit ? "updated" : "created"}, but the logo upload failed`,
        );
      } else {
        showSuccessToast(isEdit ? "Company updated." : "Company created.");
      }
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(
        error,
        isEdit ? "Could not update the company" : "Could not create the company",
      );
    }
  };

  const currentLogo = logoPreview ?? company?.logo_url ?? null;

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit company" : "Add company"}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="company-form"
            className="h-9 rounded-[10px]"
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" /> Saving…
              </>
            ) : (
              "Save"
            )}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id="company-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-2"
        >
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "flex h-[180px] w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[14px] border border-line bg-surface-secondary",
              "cursor-pointer outline-none transition-colors hover:bg-surface-secondary/70 focus-visible:ring-2 focus-visible:ring-ring",
            )}
            aria-label="Upload company logo"
          >
            {currentLogo ? (
              // eslint-disable-next-line @next/next/no-img-element -- local object URL / remote logo preview
              <img src={currentLogo} alt="Company logo" className="h-full w-full object-contain" />
            ) : (
              <>
                <IconImage01 className="size-5 text-primary" aria-hidden />
                <span className="text-sm leading-5 font-medium text-primary">Company logo</span>
              </>
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => handleLogoPick(event.target.files?.[0])}
          />

          {TEXT_FIELDS.map(({ name, label, type }) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem className="group relative">
                  <FloatingLabel floated={Boolean(field.value)}>{label}</FloatingLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type={type ?? "text"}
                      inputMode={type === "tel" ? "tel" : undefined}
                      className={floatingFieldInputClassName}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { name: "dot_number", label: "DOT number" },
                { name: "mc_number", label: "MC number" },
              ] as const
            ).map(({ name, label }) => (
              <FormField
                key={name}
                control={form.control}
                name={name}
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)}>{label}</FloatingLabel>
                    <FormControl>
                      <Input {...field} className={floatingFieldInputClassName} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
          </div>
          <p className="px-1 text-xs text-label-tertiary">
            Yards, terminals and shops are set up in{" "}
            <ScopedLink
              href="/company-settings/sites"
              prefetch={false}
              className="text-primary underline underline-offset-2"
              onClick={() => onOpenChange(false)}
            >
              Administration › Sites
            </ScopedLink>
            .
          </p>
        </form>
      </Form>
    </FormModal>
  );
};
