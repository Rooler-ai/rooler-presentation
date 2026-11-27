"use client";

import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";
import { Button } from "@/shared/ui/components/button";
import { IconAlertTriangle, IconPlus } from "@/shared/ui/icons";

import { useInsuranceContactsQuery } from "../../../hooks/use-insurance-contacts";
import type { InsuranceContact } from "../../../model/types";
import { useHiringSettingsPage } from "../../page-context";
import { FormFieldset, SettingsSection } from "@/shared/ui/settings-page";
import { InsuranceContactDialog } from "./insurance-contact-dialog";
import { InsuranceContactsTable } from "./insurance-contacts-table";
import { buildRecipientsNote, hireContactsOf } from "./insurance-contacts-lib";
import { InsuranceSettingsRows, useSetInsuranceLevel } from "./insurance-settings-rows";

type Values = HiringPipelineSettingsFormValues;

type DialogState = { open: false } | { open: true; contact: InsuranceContact | null };

/** "What each contact gets" (Figma 5764:93589) — the notice's contents and who it goes to. */
function WhatEachContactGets({ recipients }: { recipients: string }) {
  const { control } = useFormContext<Values>();
  const [completeWhen, attachMvr, trigger] = useWatch({
    control,
    name: ["insurance.complete_when", "insurance.attach_mvr", "insurance.trigger"],
  });
  const items = [
    "Driver name and date of birth",
    "CDL number, state, class and expiry date",
    "Years of CDL experience and expected start date",
    ...(attachMvr && trigger !== "cdl_review"
      ? ["The MVR, when the driver agreed to share it"]
      : []),
    ...(completeWhen === "approved"
      ? ["A link to approve or decline the driver, which completes the step"]
      : []),
  ];
  return (
    <div className="p-3">
      <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface-card px-3 py-2">
        <p className="text-base/6 font-semibold text-label">What each contact gets</p>
        <ul className="flex list-disc flex-col gap-0.5 ps-[21px] text-sm/5 font-medium text-label">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="text-sm/5 font-medium text-label-secondary">{recipients}</p>
      </div>
    </div>
  );
}

/**
 * Insurance notification (Figma 5764:92803) — the insurer contacts (saved
 * immediately, `insurance_contact:*`) and the `insurance.*` document of the page
 * form. While insurance isn't Off and no contact gets new-hire notices, the
 * backend still saves but warns on `insurance.level`: notices can't go out and
 * the Insurance step stays open on every case. The warning callout (live, from the
 * form's level and the contacts count) offers both ways out. The contacts (table, Add contact, the dialog) follow
 * `insurance_contact:*` and stay outside the form's `FormFieldset`.
 */
export function InsuranceSection() {
  const { control } = useFormContext<Values>();
  const page = useHiringSettingsPage();
  const contactsQuery = useInsuranceContactsQuery();
  const setLevel = useSetInsuranceLevel();
  const [dialog, setDialog] = useState<DialogState>({ open: false });

  const [level, autoSend] = useWatch({
    control,
    name: ["insurance.level", "insurance.auto_send"],
  });

  const { canRead, canCreate, canUpdate, canDelete } = page.contacts;
  const contacts = contactsQuery.data ?? [];
  const hireCount = page.settings.summary?.insurance_hire_contacts ?? 0;
  const recipients = canRead
    ? buildRecipientsNote(
        hireContactsOf(contacts).map((contact) => contact.name),
        autoSend,
      )
    : hireCount > 0
      ? `Goes to ${hireCount} ${hireCount === 1 ? "contact" : "contacts"}. ${autoSend ? "Sent automatically." : "You review and send it."}`
      : buildRecipientsNote([], autoSend);

  const openAdd = () => setDialog({ open: true, contact: null });

  return (
    <SettingsSection
      id="hiring-insurance"
      title="Insurance notification"
      description="Who at your insurer hears about new hires and drivers who leave, and when the notice goes out."
      action={
        canCreate ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 gap-1.5 rounded-xl border-line bg-surface px-4 text-primary [&_svg]:size-4"
            onClick={openAdd}
          >
            <IconPlus aria-hidden />
            Add contact
          </Button>
        ) : null
      }
    >
      {page.needsHireContact ? (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 bg-surface-secondary px-3 py-2.5 text-sm/5 text-label"
        >
          <IconAlertTriangle className="size-5 shrink-0 text-accent-orange" aria-hidden />
          <span className="min-w-0 flex-1 font-medium">
            No one gets new-hire notices yet, so notices can’t be sent and the Insurance step stays
            open on every case. Add a contact who gets them, or set this to Off.
          </span>
          <div className="flex shrink-0 gap-2">
            {canCreate ? (
              <Button type="button" variant="outline" className="h-8 px-3" onClick={openAdd}>
                Add contact
              </Button>
            ) : null}
            {/* A form change (insurance.level) — locked with the form; Add contact isn't. */}
            <Button
              type="button"
              variant="outline"
              className="h-8 px-3"
              disabled={page.formLocked}
              onClick={() => setLevel("off")}
            >
              Set to Off
            </Button>
          </div>
        </div>
      ) : null}

      {canRead ? (
        <div className="min-w-0 p-3">
          {contactsQuery.isError ? (
            <div className="flex items-center gap-3 text-sm/5 text-label-secondary">
              <span className="min-w-0 flex-1">Could not load the contacts.</span>
              <Button
                type="button"
                variant="outline"
                className="h-8 px-3"
                onClick={() => void contactsQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : (
            <InsuranceContactsTable
              contacts={contacts}
              isLoading={contactsQuery.isPending}
              canUpdate={canUpdate}
              canDelete={canDelete}
              onEdit={(contact) => setDialog({ open: true, contact })}
            />
          )}
        </div>
      ) : null}

      <FormFieldset>
        <InsuranceSettingsRows />
      </FormFieldset>

      {level === "off" ? null : <WhatEachContactGets recipients={recipients} />}

      {canCreate || canUpdate ? (
        <InsuranceContactDialog
          open={dialog.open}
          contact={dialog.open ? dialog.contact : null}
          onOpenChange={(open) => {
            if (!open) setDialog({ open: false });
          }}
        />
      ) : null}
    </SettingsSection>
  );
}
