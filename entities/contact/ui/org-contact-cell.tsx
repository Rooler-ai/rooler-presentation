"use client";

import { useCallback, useState } from "react";
import { isCanceledError, logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { ComboboxSelector } from "@/shared/ui/components/combobox-selector";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { CreateContactForm } from "@/shared/ui/create-contact-form";
import { contactsApi } from "../api";
import {
  mapOrgContactToComboboxOption,
  type CreateContactRequest,
  type OrgContact,
} from "../model";

export interface OrgContactCellProps {
  value: string | null;
  currentLabel?: string | null;
  placeholder: string;
  useNameAsValue?: boolean;
  addButtonLabel?: string;
  /**
   * Trigger styling. Defaults to the borderless look a table cell wants; forms
   * pass `h-8` (or their own height) to get the bordered input treatment.
   */
  className?: string;
  onChange: (val: string | null, label?: string) => void;
}

/**
 * Self-contained org-contact selector cell — manages its own options/loading
 * state (so fetching doesn't invalidate a columns useMemo and remount
 * selectors) and includes an inline "create org contact" dialog.
 */
export function OrgContactCell({
  value,
  currentLabel,
  placeholder,
  useNameAsValue = false,
  addButtonLabel = "New org contact",
  className = "h-8 border-none shadow-none bg-transparent",
  onChange,
}: OrgContactCellProps) {
  const [options, setOptions] = useState<Array<{ value: string; label: string }>>(
    value && currentLabel ? [{ value, label: currentLabel }] : [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const search = useCallback(
    async (query = "") => {
      setIsLoading(true);
      try {
        const res = await contactsApi.listContacts({
          kind: "org",
          search: query || undefined,
          limit: 25,
        });
        const mapped = res.items.map((c) => {
          const name = (c as OrgContact).name;
          return { value: useNameAsValue ? name : c.uuid, label: name };
        });
        setOptions(mapped);
      } catch (error) {
        // A superseded request is not a failure. Otherwise the previous options
        // stay on screen (an empty list would read as "no matches"); the
        // interceptor reported the HTTP failure, this is the report for a local throw.
        if (isCanceledError(error)) return;
        logger.captureException(error, { source: "org-contact-cell/search" });
        showApiErrorToast(error, "Could not search contacts.");
      } finally {
        setIsLoading(false);
      }
    },
    [useNameAsValue],
  );

  const handleCreate = useCallback(
    async (data: CreateContactRequest) => {
      setIsCreating(true);
      try {
        const created = (await contactsApi.createContact(data)) as OrgContact;
        const mapped = mapOrgContactToComboboxOption(created);
        const newOpt = {
          value: useNameAsValue ? created.name : mapped.value,
          label: mapped.label,
        };
        setOptions((prev) => [newOpt, ...prev]);
        onChange(newOpt.value, newOpt.label);
        setIsDialogOpen(false);
      } finally {
        setIsCreating(false);
      }
    },
    [useNameAsValue, onChange],
  );

  return (
    <>
      <ComboboxSelector
        value={value}
        onChange={(val) => onChange(val, options.find((o) => o.value === val)?.label)}
        options={options}
        placeholder={placeholder}
        searchPlaceholder="Search orgs..."
        emptyMessage="No org found."
        type="contact_org"
        onOpen={() => search()}
        onSearch={search}
        isLoading={isLoading}
        allowNone
        noneLabel="None"
        className={className}
        showAddButton
        addButtonLabel={addButtonLabel}
        onAddClick={() => setIsDialogOpen(true)}
      />
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Org Contact</DialogTitle>
            <DialogDescription>Add a new organization contact.</DialogDescription>
          </DialogHeader>
          <CreateContactForm
            kind="org"
            onSubmit={handleCreate}
            onCancel={() => setIsDialogOpen(false)}
            isLoading={isCreating}
            className="mt-4"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
