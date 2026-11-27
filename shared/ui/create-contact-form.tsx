"use client";

import { useState } from "react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { PhoneField } from "@/shared/ui/components/phone-field";
import { Label } from "@/shared/ui/components/label";
import { Spinner } from "@/shared/ui/components/kibo-ui/spinner";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { toE164, isE164 } from "@/shared/schemas";
import { useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import type { OrgContactCreate, PersonContactCreate } from "@/shared/api/generated/models";

type CreateContactRequest = PersonContactCreate | OrgContactCreate;

export interface CreateContactFormProps {
  kind: "person" | "org";
  isLoading?: boolean;
  onSubmit: (data: CreateContactRequest) => Promise<void>;
  onCancel: () => void;
  className?: string;
  /**
   * The company a new PERSON contact belongs to — the company of the record
   * it is created for (a claim's `company.uuid`). Sent only when it is not
   * the page's one company (the backend defaults to that one and needs the
   * field under several). Organization contacts are org-owned and ignore it.
   */
  companyUuid?: string | null;
}

export function CreateContactForm({
  kind,
  isLoading = false,
  onSubmit,
  onCancel,
  className,
  companyUuid = null,
}: CreateContactFormProps) {
  const singleCompanyId = useSingleCompanyId();
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const phone = toE164(formData.phone);
      if (phone && !isE164(phone)) {
        const msg = "Enter a valid phone number";
        setError(msg);
        throw new Error(msg);
      }
      if (kind === "person") {
        if (!formData.first_name && !formData.last_name) {
          const msg = "First name or last name is required";
          setError(msg);
          throw new Error(msg);
        }
        await onSubmit(
          withCompanyUuid(
            {
              kind: "person",
              first_name: formData.first_name || undefined,
              last_name: formData.last_name || undefined,
              email: formData.email || null,
              phone: phone || null,
              job_title: formData.job_title || null,
              company_name: formData.company_name || null,
            } satisfies PersonContactCreate,
            companyUuid,
            singleCompanyId,
          ),
        );
      } else {
        if (!formData.name) {
          const msg = "Name is required";
          setError(msg);
          throw new Error(msg);
        }
        await onSubmit({
          kind: "org",
          name: formData.name,
          email: formData.email || null,
          phone: phone || null,
          website: formData.website || null,
        });
      }
    } catch (err) {
      // The local "required" throws above already put their text under the
      // field; a request failure (reported by the interceptor) gets the toast.
      if (!error) showApiErrorToast(err, "Failed to create contact");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={cn("flex flex-col gap-5", className)}>
      {kind === "person" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="first_name">First Name</Label>
              <Input
                id="first_name"
                name="first_name"
                placeholder="Jane"
                value={formData.first_name || ""}
                onChange={handleInputChange}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="last_name">Last Name</Label>
              <Input
                id="last_name"
                name="last_name"
                placeholder="Doe"
                value={formData.last_name || ""}
                onChange={handleInputChange}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="job_title">Job Title</Label>
            <Input
              id="job_title"
              name="job_title"
              placeholder="Insurance Adjuster"
              value={formData.job_title || ""}
              onChange={handleInputChange}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="company_name">Company</Label>
            <Input
              id="company_name"
              name="company_name"
              placeholder="Acme Insurance Co."
              value={formData.company_name || ""}
              onChange={handleInputChange}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="jane@example.com"
                value={formData.email || ""}
                onChange={handleInputChange}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="phone">Phone</Label>
              <PhoneField
                id="phone"
                name="phone"
                placeholder="555-123-4567"
                value={formData.phone || ""}
                onChange={handleInputChange}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Organization Name *</Label>
            <Input
              id="name"
              name="name"
              placeholder="Acme Corp"
              value={formData.name || ""}
              onChange={handleInputChange}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="contact@acme.com"
                value={formData.email || ""}
                onChange={handleInputChange}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="phone">Phone</Label>
              <PhoneField
                id="phone"
                name="phone"
                placeholder="555-123-4567"
                value={formData.phone || ""}
                onChange={handleInputChange}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              name="website"
              placeholder="https://example.com"
              value={formData.website || ""}
              onChange={handleInputChange}
            />
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting || isLoading}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting || isLoading} className="flex-1">
          {isSubmitting || isLoading ? (
            <>
              <Spinner />
              Creating...
            </>
          ) : (
            "Create Contact"
          )}
        </Button>
      </div>
    </form>
  );
}
