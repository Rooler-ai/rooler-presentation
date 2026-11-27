"use client";

import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";

import { useEffect } from "react";
import type { UseFormReturn } from "react-hook-form";

import type { DriverContractRead, FuelCardRead } from "@/shared/api/generated/models";
import type {
  EditDriverAssignmentsFormValues,
  EditDriverComplianceFormValues,
  EditDriverContactFormValues,
  EditDriverFuelCardFormValues,
  EditDriverPreferencesFormValues,
} from "@/shared/schemas";
import type { DriverContractFormValues } from "@/shared/schemas/driver-contract-form.schema";
import {
  ChipsInput,
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditManagerField,
  EditPhoneField,
  EditSelectField,
  EditTextField,
  ScopedLink,
} from "@/shared/ui";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import {
  IconClipboard,
  IconCreditCard02,
  IconFile06,
  IconPhone,
  IconShield02,
} from "@/shared/ui/icons";

import {
  CONTRACT_TYPE_OPTIONS,
  TRUE_FALSE_OPTIONS,
  YES_NO_OPTIONS,
} from "../../../lib/driver-detail-view";
import { EditCardShell } from "./edit-card-shell";

const RATE_TYPE_OPTIONS = [
  { value: "cpm", label: "CPM" },
  { value: "percentage", label: "Percentage" },
] as const;

/** Grey helper line for cards whose backing record doesn't exist yet. */
function CardHint({ children }: { children: React.ReactNode }) {
  return <p className="text-sm/5 font-medium text-label-tertiary">{children}</p>;
}

/**
 * What a pool driver's company-work cards say instead of a form (ADR 0007):
 * equipment, dispatcher, contract and employment terms all need an employer.
 * The Assign action itself arrives with the assignment dialogs (M8).
 */
const POOL_HINT = "Assign this driver to a company to set equipment and employment terms.";

export function DriverAssignmentsEditCard({
  form,
  isPool = false,
  companyUuid = null,
}: {
  form: UseFormReturn<EditDriverAssignmentsFormValues>;
  /** In the unassigned pool — the pointers 400 there, so the card only explains. */
  isPool?: boolean;
  /**
   * The driver's employer: a unit must CURRENTLY be at it or the PATCH is a 400
   * (ADR 0007), so the pickers list only its units (`params.companyUuid`).
   */
  companyUuid?: string | null;
}) {
  const coDriverUuid = form.watch("co_driver_uuid");

  // Unpairing makes the split meaningless — clear it so Save doesn't leave a
  // stale percentage behind on a driver with no co-driver.
  useEffect(() => {
    if (!coDriverUuid) form.setValue("payment_allocation", "");
  }, [coDriverUuid, form]);

  if (isPool) {
    return (
      <EditCardShell icon={IconClipboard} title="Current assignments">
        <CardHint>{POOL_HINT}</CardHint>
      </EditCardShell>
    );
  }

  return (
    <EditCardShell icon={IconClipboard} title="Current assignments">
      <Form {...form}>
        <EditFieldRow>
          <EditEntityField
            control={form.control}
            name="current_truck_uuid"
            label="Truck"
            entityType="truck"
            // A held unit stays pickable — Save confirms the takeover (409 → dialog).
            params={{ allowUnavailable: true, companyUuid }}
          />
          <EditEntityField
            control={form.control}
            name="current_trailer_uuid"
            label="Trailer"
            entityType="trailer"
            params={{ allowUnavailable: true, companyUuid }}
          />
        </EditFieldRow>
        <EditEntityField
          control={form.control}
          name="co_driver_uuid"
          label="Co-Driver"
          entityType="driver"
          params={{ companyUuid }}
        />
        {coDriverUuid ? (
          <EditTextField
            control={form.control}
            name="payment_allocation"
            label="Payment split, %"
            inputMode="decimal"
            required
          />
        ) : null}
        {/* One person OR one team manages the driver — the control keeps
            the two slots mutually exclusive (backend explainer #174 §3). */}
        <EditManagerField
          control={form.control}
          dispatcherName="current_dispatcher_uuid"
          teamName="managing_team_uuid"
          label="Dispatcher"
          companyUuids={companyUuid ? [companyUuid] : null}
        />
      </Form>
    </EditCardShell>
  );
}

export function DriverContractEditCard({
  form,
  preferencesForm,
  contract,
  isPool = false,
}: {
  form: UseFormReturn<DriverContractFormValues>;
  /** Dispatch-visibility flags — stored on the DRIVER (BAC-300), shown here. */
  preferencesForm: UseFormReturn<EditDriverPreferencesFormValues>;
  contract: DriverContractRead | null | undefined;
  /** In the unassigned pool — the contract routes 400 and the terms 409 there. */
  isPool?: boolean;
}) {
  // No record is not a lock — a filled-in draft becomes a new active contract
  // on Save, so the fields stay enabled either way.
  const rateType = form.watch("rate_type");

  if (isPool) {
    return (
      <EditCardShell icon={IconFile06} title="Contract">
        <CardHint>{POOL_HINT}</CardHint>
      </EditCardShell>
    );
  }

  return (
    <EditCardShell icon={IconFile06} title="Contract">
      {!contract ? (
        <CardHint>No contract yet — fill in the terms to create one (starts active).</CardHint>
      ) : null}
      <Form {...form}>
        <EditFieldRow>
          <EditSelectField
            control={form.control}
            name="contract_type"
            label="Contract type"
            options={CONTRACT_TYPE_OPTIONS}
          />
          <EditSelectField
            control={form.control}
            name="rate_type"
            label="Payment type"
            options={RATE_TYPE_OPTIONS}
          />
        </EditFieldRow>
        {rateType === "cpm" ? (
          <EditFieldRow>
            <EditTextField control={form.control} name="loaded_cpm" label="Loaded CPM, $/mi" />
            <EditTextField control={form.control} name="empty_cpm" label="Empty CPM, $/mi" />
          </EditFieldRow>
        ) : (
          <EditTextField control={form.control} name="rate_value" label="Percentage, %" />
        )}
        <EditFieldRow>
          <EditTextField control={form.control} name="contract_number" label="Contract number" />
          <EditTextField control={form.control} name="hold_weeks" label="Hold weeks" />
        </EditFieldRow>
        <EditTextField
          control={form.control}
          name="termination_notice_days"
          label="Termination notice, days"
        />
        <EditFieldRow>
          <EditDateField control={form.control} name="contract_start_date" label="Start date" />
          <EditDateField control={form.control} name="contract_end_date" label="End date" />
        </EditFieldRow>
      </Form>
      <Form {...preferencesForm}>
        <EditFieldRow>
          <EditSelectField
            control={preferencesForm.control}
            name="show_trip_rates"
            label="Show trip rates"
            options={YES_NO_OPTIONS}
          />
          <EditSelectField
            control={preferencesForm.control}
            name="show_loaded_miles"
            label="Show loaded miles"
            options={YES_NO_OPTIONS}
          />
        </EditFieldRow>
        <EditFieldRow>
          <EditSelectField
            control={preferencesForm.control}
            name="show_empty_miles"
            label="Show empty miles"
            options={YES_NO_OPTIONS}
          />
          <EditSelectField
            control={preferencesForm.control}
            name="attach_rc_on_dispatch"
            label="Attach RC on dispatch"
            options={YES_NO_OPTIONS}
          />
        </EditFieldRow>
      </Form>
    </EditCardShell>
  );
}

export function DriverFuelCardEditCard({
  form,
  card,
}: {
  form: UseFormReturn<EditDriverFuelCardFormValues>;
  card: FuelCardRead | null | undefined;
}) {
  const disabled = !card;
  /* Creating and (re)assigning cards is the Fuel cards page's job — the full
     form already lives there, so this card only edits attributes and links
     out instead of duplicating it. */
  const fuelCardsLink = (
    <ScopedLink href="/fuel/cards" className="text-primary hover:underline">
      Fuel cards
    </ScopedLink>
  );

  return (
    <EditCardShell icon={IconCreditCard02} title="Card info">
      {disabled ? (
        <CardHint>No fuel card assigned — create or hand one over on {fuelCardsLink}.</CardHint>
      ) : (
        <CardHint>
          Card {card.card_number} — reassignment goes through {fuelCardsLink}.
        </CardHint>
      )}
      <Form {...form}>
        <EditTextField
          control={form.control}
          name="nickname"
          label="Nickname"
          disabled={disabled}
        />
        <EditFieldRow>
          <EditSelectField
            control={form.control}
            name="billable"
            label="Billable"
            options={TRUE_FALSE_OPTIONS}
            disabled={disabled}
          />
          <EditSelectField
            control={form.control}
            name="auto_calculate"
            label="Auto calculate"
            options={TRUE_FALSE_OPTIONS}
            disabled={disabled}
          />
        </EditFieldRow>
      </Form>
    </EditCardShell>
  );
}

export function DriverComplianceEditCard({
  form,
  isPool = false,
  hasRecord = true,
}: {
  form: UseFormReturn<EditDriverComplianceFormValues>;
  /** In the unassigned pool — a FIRST record cannot be created there (404); an existing one still edits. */
  isPool?: boolean;
  hasRecord?: boolean;
}) {
  if (isPool && !hasRecord) {
    return (
      <EditCardShell icon={IconShield02} title="Compliance record">
        <CardHint>Assign this driver to a company to create their compliance record.</CardHint>
      </EditCardShell>
    );
  }

  return (
    <EditCardShell icon={IconShield02} title="Compliance record">
      <Form {...form}>
        <EditFieldRow>
          <EditTextField
            control={form.control}
            name="driver_license"
            label="Driver license number"
          />
          {/* A list, not free text: the API takes this state as a two-letter
              code only and answered a typed "Texas" with a 500. */}
          <EditSelectField
            control={form.control}
            name="license_state"
            label="License state"
            options={US_STATE_OPTIONS}
          />
        </EditFieldRow>
        <EditFieldRow>
          <EditDateField
            control={form.control}
            name="license_issue_date"
            label="License issue date"
          />
          <EditDateField
            control={form.control}
            name="license_expiration"
            label="License expiration"
          />
        </EditFieldRow>
        <EditFieldRow>
          <EditDateField
            control={form.control}
            name="med_card_issue_date"
            label="Med card issue date"
          />
          <EditDateField
            control={form.control}
            name="med_card_expiration_date"
            label="Med card expiration"
          />
        </EditFieldRow>
        <EditTextField
          control={form.control}
          name="total_experience"
          label="Total experience (months)"
        />
        <FormField
          control={form.control}
          name="endorsement_list"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <ChipsInput
                  tags={field.value.map((text: string) => ({ id: text, text }))}
                  onChange={(tags) => field.onChange(tags.map((tag) => tag.text))}
                  placeholder="Add an endorsement"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </Form>
    </EditCardShell>
  );
}

export function DriverContactEditCard({
  form,
  hasContact,
}: {
  form: UseFormReturn<EditDriverContactFormValues>;
  hasContact: boolean;
}) {
  // No record is not a lock (BAC-298): a filled-in draft becomes the driver's
  // emergency contact on Save, linked via owner_type/owner_uuid.
  return (
    <EditCardShell icon={IconPhone} title="Contact">
      {!hasContact ? <CardHint>No emergency contact yet — fill in to create one.</CardHint> : null}
      <Form {...form}>
        <EditFieldRow>
          <EditTextField control={form.control} name="first_name" label="First name" />
          <EditTextField control={form.control} name="last_name" label="Last name" />
        </EditFieldRow>
        <EditFieldRow>
          <EditPhoneField control={form.control} name="phone" label="Contact phone number" />
          <EditTextField control={form.control} name="relationship" label="Relationship" />
        </EditFieldRow>
        <EditTextField control={form.control} name="email" label="Contact email address" />
        <EditTextField control={form.control} name="address_line1" label="Contact's address 1" />
        <EditTextField control={form.control} name="address_line2" label="Contact's address 2" />
        <EditFieldRow>
          <EditTextField control={form.control} name="country" label="Country" />
          <EditTextField control={form.control} name="city" label="City" />
        </EditFieldRow>
        <EditFieldRow>
          <EditTextField control={form.control} name="state" label="State" />
          <EditTextField control={form.control} name="postal_code" label="Zip code" />
        </EditFieldRow>
      </Form>
    </EditCardShell>
  );
}
