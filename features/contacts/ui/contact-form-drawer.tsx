"use client";

import React, { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { useIsMobile } from "@/shared/hooks/use-mobile";
import {
  CompanyField,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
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
import { PhoneField } from "@/shared/ui/components/phone-field";
import { Switch } from "@/shared/ui/components/switch";
import { Tabs, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";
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
import { getDuplicateNumberError } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { COMPANY_REQUIRED_MESSAGE, useSingleCompanyId } from "@/shared/tenancy";

import { useCreateContactMutation, useUpdateContactMutation } from "../hooks/use-contact-mutations";
import {
  contactFormSchema,
  contactFormValuesToCreate,
  contactFormValuesToUpdate,
  contactToFormValues,
  defaultContactFormValues,
  type ContactFormValues,
} from "../model/contact-form-schema";
import type { ContactRead, ContactsListContactsKind } from "../model/types";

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

export interface ContactFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Kind the form opens on for create — defaults to the table's active tab. */
  defaultKind?: ContactsListContactsKind;
  /** When set, the drawer edits this contact (PATCH); otherwise it creates one. */
  contact?: ContactRead | null;
}

/**
 * Create/edit drawer for contacts. One form covers both kinds; for create a
 * toggle switches the person/org fields, while edit locks the kind (the API
 * won't change it). Submit POSTs or PATCHes `/api/v1/core/contacts` and
 * invalidates the contacts cache so the table refreshes.
 */
export function ContactFormDrawer({
  open,
  onOpenChange,
  defaultKind = "person",
  contact = null,
}: ContactFormDrawerProps) {
  const isMobile = useIsMobile();
  const isEdit = Boolean(contact);
  // RBAC: `contact:update` when editing, `contact:create` otherwise — no
  // permission hides the submit (entry points are gated by the table too).
  const canSubmit = useCan(isEdit ? PERMISSIONS.CONTACT_UPDATE : PERMISSIONS.CONTACT_CREATE);
  const createMutation = useCreateContactMutation();
  const updateMutation = useUpdateContactMutation();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  // A standalone person contact belongs to one company: under several the
  // drawer asks which (`CompanyField`, hidden and preset under one).
  const singleCompanyId = useSingleCompanyId();

  const initialValues = contact
    ? contactToFormValues(contact)
    : defaultContactFormValues(defaultKind);

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema) as unknown as Resolver<ContactFormValues>,
    defaultValues: initialValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // Prefill (edit) or clear (create) whenever the drawer opens for a new target.
  useEffect(() => {
    if (!open) return;
    form.reset(contact ? contactToFormValues(contact) : defaultContactFormValues(defaultKind));
  }, [open, contact, defaultKind, form]);

  const handleOpenChange = (value: boolean) => {
    if (!value) {
      form.reset(contact ? contactToFormValues(contact) : defaultContactFormValues(defaultKind));
    }
    onOpenChange(value);
  };

  const handleSubmit = async (values: ContactFormValues) => {
    try {
      if (contact) {
        await updateMutation.mutateAsync({
          uuid: contact.uuid,
          data: contactFormValuesToUpdate(values),
        });
        showSuccessToast("Contact updated.");
      } else {
        if (values.kind === "person" && singleCompanyId === null && !values.company_uuid) {
          form.setError("company_uuid", { type: "manual", message: COMPANY_REQUIRED_MESSAGE });
          return;
        }
        await createMutation.mutateAsync(contactFormValuesToCreate(values, singleCompanyId));
        showSuccessToast("Contact created.");
      }
      handleOpenChange(false);
    } catch (error: unknown) {
      // "Needs exactly one company" (422) lands on the company field.
      if (setCompanyChoiceError(error, form.setError)) return;
      // An organization contact whose email is already taken is a 409 naming
      // `email`: mark the field and keep the drawer open — the user fixes it
      // where they typed it. Everything else is toasted with the backend's
      // sentence.
      const duplicate = getDuplicateNumberError(error);
      if (duplicate?.field === "email") {
        form.setError("email", { type: "server", message: duplicate.message });
        return;
      }
      showApiErrorToast(
        error,
        isEdit ? "Could not update the contact." : "Could not create the contact.",
      );
    }
  };

  const kind = form.watch("kind");
  const title = isEdit ? "Edit Contact" : "Create Contact";
  const submitLabel = isEdit ? "Save Changes" : "Create Contact";

  const body = (
    <div className="grid gap-6 py-2">
      {/* Kind is chosen only on create; it can't change on edit, so hide it. */}
      {isEdit ? null : (
        <FormField
          control={form.control}
          name="kind"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Type</FormLabel>
              <FormControl>
                <Tabs value={field.value} onValueChange={field.onChange}>
                  <TabsList>
                    <TabsTrigger value="person">Person</TabsTrigger>
                    <TabsTrigger value="org">Organization</TabsTrigger>
                  </TabsList>
                </Tabs>
              </FormControl>
            </FormItem>
          )}
        />
      )}

      <FormSection title="Details">
        {/* Only a NEW person contact picks its company; an organization
            contact is org-owned, and an existing contact keeps its own. */}
        {!isEdit && kind === "person" ? <CompanyField /> : null}
        {kind === "org" ? (
          <>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Organization name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ""}
                      placeholder="e.g. Acme Logistics"
                      className="h-8 text-sm"
                      autoComplete="off"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="org_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Organization type</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ""}
                      placeholder="e.g. carrier, agency"
                      className="h-8 text-sm"
                      autoComplete="off"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="first_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>First name</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        placeholder="Jane"
                        className="h-8 text-sm"
                        autoComplete="off"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="last_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last name</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        placeholder="Doe"
                        className="h-8 text-sm"
                        autoComplete="off"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="company_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ""}
                      placeholder="Company name"
                      className="h-8 text-sm"
                      autoComplete="off"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="job_title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Job title</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ""}
                      placeholder="e.g. Dispatcher"
                      className="h-8 text-sm"
                      autoComplete="off"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </>
        )}
      </FormSection>

      <FormSection title="Contact">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  type="email"
                  placeholder="name@example.com"
                  className="h-8 text-sm"
                  autoComplete="off"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Phone</FormLabel>
              <FormControl>
                <PhoneField
                  {...field}
                  value={field.value ?? ""}
                  placeholder="(555) 123-4567"
                  className="h-8 text-sm"
                  autoComplete="off"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="website"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Website</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  placeholder="https://example.com"
                  className="h-8 text-sm"
                  autoComplete="off"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </FormSection>

      <FormSection title="Location">
        <div className="grid grid-cols-2 gap-3">
          <FormField
            control={form.control}
            name="city"
            render={({ field }) => (
              <FormItem>
                <FormLabel>City</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value ?? ""}
                    className="h-8 text-sm"
                    autoComplete="off"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="state"
            render={({ field }) => (
              <FormItem>
                <FormLabel>State</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value ?? ""}
                    className="h-8 text-sm"
                    autoComplete="off"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="is_active"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between gap-4">
              <FormLabel>Active</FormLabel>
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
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
      {canSubmit ? (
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
      ) : null}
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

export default React.memo(ContactFormDrawer);
