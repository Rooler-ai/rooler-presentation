"use client";

import React from "react";
import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Smartphone,
  Trash2,
  User,
} from "lucide-react";

import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/shared/ui/components/sheet";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useContactDetailQuery } from "../hooks/use-contact-detail-query";
import {
  formatContactDate,
  getContactAddress,
  getContactName,
  getContactSubtype,
} from "../lib/format";
import { isOrgContact, type ContactRead } from "../model/types";

export interface ContactDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Contact to load; the drawer fetches `/api/v1/core/contacts/{uuid}`. */
  contactUuid: string | null;
  /** Open the edit form for the loaded contact — shows the footer "Edit" action. */
  onEdit?: (contact: ContactRead) => void;
  /** Request deletion of the loaded contact — shows the footer "Delete" action. */
  onDelete?: (contact: ContactRead) => void;
}

/**
 * Read-only contact detail. Identity plate (kind-shaped monogram tinted by a
 * hue derived from the contact's name) sits above the actions you take on a
 * contact — copyable email/phone, an open-link website — then the quieter
 * record fields.
 */
export function ContactDetailDrawer({
  open,
  onOpenChange,
  contactUuid,
  onEdit,
  onDelete,
}: ContactDetailDrawerProps) {
  const { data, isLoading, isError, error, refetch, isFetching } = useContactDetailQuery(
    open ? contactUuid : null,
  );

  // RBAC: the footer Edit/Delete actions need `contact:update` / `contact:delete`.
  const canUpdate = useCan(PERMISSIONS.CONTACT_UPDATE);
  const canDelete = useCan(PERMISSIONS.CONTACT_DELETE);

  const handleEdit = (contact: ContactRead) => {
    onOpenChange(false);
    onEdit?.(contact);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:!max-w-md">
        <SheetHeader className="sr-only">
          <SheetTitle>Contact details</SheetTitle>
        </SheetHeader>

        {isError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-destructive">{getErrorMessage(error)}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              {isFetching ? "Retrying…" : "Retry"}
            </Button>
          </div>
        ) : isLoading || !data ? (
          <DetailSkeleton />
        ) : (
          <ContactDetailBody
            contact={data}
            onEdit={onEdit && canUpdate ? handleEdit : undefined}
            onDelete={onDelete && canDelete ? onDelete : undefined}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

export default React.memo(ContactDetailDrawer);

/* ------------------------------------------------------------------ body -- */

function ContactDetailBody({
  contact,
  onEdit,
  onDelete,
}: {
  contact: ContactRead;
  onEdit?: (contact: ContactRead) => void;
  onDelete?: (contact: ContactRead) => void;
}) {
  const org = isOrgContact(contact);
  const name = getContactName(contact);
  const subtype = getContactSubtype(contact);
  const address = getContactAddress(contact);
  const isActive = contact.is_active !== false;

  const person = org ? null : contact;
  const email = contact.email?.trim() || null;
  const phone = contact.phone?.trim() || null;
  const mobile = person?.mobile?.trim() || null;
  const website = contact.website?.trim() || null;
  const company = person?.company_name?.trim() || null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b px-6 pb-5 pt-12">
        {/* Name leads; the status sits beside it, the rest reads underneath. */}
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 text-2xl font-semibold leading-tight tracking-tight text-foreground">
            {name}
          </h2>

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              isActive
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "border-border bg-muted text-muted-foreground"
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${isActive ? "bg-emerald-500" : "bg-muted-foreground/50"}`}
            />
            {isActive ? "Active" : "Inactive"}
          </span>
        </div>

        {/* Kind + role sit under the name. */}
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {org ? <Building2 className="size-3 shrink-0" /> : <User className="size-3 shrink-0" />}
          <span className="shrink-0">{org ? "Organization" : "Person"}</span>
          {subtype ? <span className="text-muted-foreground/40">·</span> : null}
          {subtype ? <span className="truncate normal-case tracking-normal">{subtype}</span> : null}
        </p>
        {company ? <p className="mt-1 text-sm text-muted-foreground">{company}</p> : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 pt-6">
        {/* Reach — the actions you take on a contact. */}
        {email || phone || mobile || website ? (
          <Section title="Reach">
            <div className="overflow-hidden rounded-lg border">
              {email ? <CopyRow icon={Mail} label="Email" value={email} /> : null}
              {phone ? <CopyRow icon={Phone} label="Phone" value={phone} /> : null}
              {mobile ? <CopyRow icon={Smartphone} label="Mobile" value={mobile} /> : null}
              {website ? <LinkRow value={website} /> : null}
            </div>
          </Section>
        ) : null}

        {/* Details — the quieter descriptors. */}
        <Section title="Details">
          <dl className="grid gap-px overflow-hidden rounded-lg border bg-border">
            <DefRow label="Type" value={subtype} />
            {person ? <DefRow label="Relationship" value={person.relationship} /> : null}
            {person ? (
              <DefRow label="Primary contact" value={person.is_primary ? "Yes" : "No"} />
            ) : null}
            <DefRow
              label="Location"
              value={
                address ? (
                  <span className="inline-flex items-start gap-1.5 whitespace-pre-line text-right">
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/70" />
                    {address}
                  </span>
                ) : null
              }
            />
          </dl>
        </Section>

        {/* Record — provenance. */}
        <Section title="Record">
          <dl className="grid gap-px overflow-hidden rounded-lg border bg-border">
            <DefRow label="Created" value={formatContactDate(contact.created_at)} />
            <DefRow label="Updated" value={formatContactDate(contact.updated_at)} />
          </dl>
        </Section>
      </div>

      {onEdit || onDelete ? (
        <div className="flex shrink-0 items-center gap-2 border-t px-6 py-4">
          {onEdit ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => onEdit(contact)}
            >
              <Pencil className="mr-2 size-4" /> Edit
            </Button>
          ) : null}
          {onDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => onDelete(contact)}
            >
              <Trash2 className="mr-2 size-4" /> Delete
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------- fragments -- */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 first:mt-0">
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function DefRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 bg-card px-3.5 py-2.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-medium text-foreground">
        {value === null || value === undefined || value === "" ? (
          <span className="text-muted-foreground/50">—</span>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

function CopyRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      showSuccessToast(`${label} copied.`);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable (e.g. insecure context) — say so, like every other copy button.
      showErrorToast("Could not copy to clipboard.");
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy ${label.toLowerCase()}`}
      className="group flex w-full items-center gap-3 border-b bg-card px-3.5 py-2.5 text-left transition-colors last:border-b-0 hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        <span className="block truncate text-sm text-foreground">{value}</span>
      </span>
      {copied ? (
        <Check className="size-4 shrink-0 text-emerald-500" />
      ) : (
        <Copy className="size-4 shrink-0 text-muted-foreground/50 transition-colors group-hover:text-muted-foreground" />
      )}
    </button>
  );
}

function LinkRow({ value }: { value: string }) {
  const href = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex w-full items-center gap-3 border-b bg-card px-3.5 py-2.5 text-left transition-colors last:border-b-0 hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <ExternalLink className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Website
        </span>
        <span className="block truncate text-sm text-foreground">{value}</span>
      </span>
      <ExternalLink className="size-4 shrink-0 text-muted-foreground/50 transition-colors group-hover:text-muted-foreground" />
    </a>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-1 flex-col p-6">
      <div className="flex items-start justify-between">
        <Skeleton className="size-14 rounded-full" />
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <Skeleton className="mt-5 h-3 w-28" />
      <Skeleton className="mt-2 h-6 w-44" />
      <Skeleton className="mt-1.5 h-4 w-32" />
      <Skeleton className="mt-8 h-3 w-16" />
      <Skeleton className="mt-2 h-[8.5rem] w-full rounded-lg" />
      <Skeleton className="mt-6 h-3 w-16" />
      <Skeleton className="mt-2 h-[7rem] w-full rounded-lg" />
    </div>
  );
}
