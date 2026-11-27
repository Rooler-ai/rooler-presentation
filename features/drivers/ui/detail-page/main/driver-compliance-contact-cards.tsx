"use client";

import type {
  DriverComplianceRead,
  OrgContactRead,
  PersonContactRead,
} from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { InfoGridCard, type InfoGridItem } from "@/shared/ui";
import { IconPhone, IconShield02 } from "@/shared/ui/icons";

import { useDriverComplianceQuery } from "../../../hooks/use-driver-compliance";
import { useDriverEmergencyContactQuery } from "../../../hooks/use-driver-related-records";
import { DriverHomeTerminalField } from "./driver-home-terminal-field";
import { DriverTelegramCard } from "./driver-telegram-card";
import { withLoadingValues } from "./info-card-loading";

const complianceItems = (record: DriverComplianceRead | null | undefined): InfoGridItem[] => [
  { label: "Driver license number", value: record?.driver_license },
  { label: "License state", value: record?.license_state },
  {
    label: "License issue date",
    value: record?.license_issue_date ? formatDate(record.license_issue_date) : null,
  },
  {
    label: "License expiration",
    value: record?.license_expiration ? formatDate(record.license_expiration) : null,
  },
  {
    label: "Med card issue date",
    value: record?.med_card_issue_date ? formatDate(record.med_card_issue_date) : null,
  },
  {
    label: "Med card expiration",
    value: record?.med_card_expiration_date ? formatDate(record.med_card_expiration_date) : null,
  },
  { label: "Total experience (months)", value: record?.total_experience, span: "full" },
  {
    label: "Endorsements",
    value: record?.endorsement_list?.length ? record.endorsement_list.join(", ") : null,
    span: "full",
  },
];

type EmergencyContact = PersonContactRead | OrgContactRead;

/* `kind` is optional on both halves of the `/core/contacts` union, so TS can't
   discriminate on it directly — hence the explicit guard. */
const isPersonContact = (contact: EmergencyContact): contact is PersonContactRead =>
  contact.kind !== "org";

/** Person carries first/last name, org a single `name`. */
const contactName = (contact: EmergencyContact) =>
  isPersonContact(contact)
    ? [contact.first_name, contact.last_name].filter(Boolean).join(" ") || null
    : contact.name;

const contactItems = (contact: EmergencyContact | null | undefined): InfoGridItem[] => {
  const person = contact && isPersonContact(contact) ? contact : null;
  return [
    { label: "Contact name", value: contact ? contactName(contact) : null },
    { label: "Contact phone number", value: contact?.phone },
    { label: "Relationship to the driver", value: person?.relationship },
    { label: "Contact email address", value: contact?.email },
    { label: "Contact's address 1", value: contact?.address_line1, span: "full" },
    { label: "Contact's address 2", value: contact?.address_line2, span: "full" },
    { label: "Country", value: person?.country },
    { label: "City", value: contact?.city },
    { label: "State", value: contact?.state },
    { label: "Zip code", value: contact?.postal_code },
  ];
};

/**
 * Compliance record + emergency Contact + Telegram card row of the Main tab
 * (Figma 1643:118332). The design's third slot — a Mobile app card — is still
 * left out (that block is being reworked separately); Telegram fills the row
 * instead (handoff: driver-attributed Telegram groups, migration
 * `0052_telegram_bot_group_driver`).
 */
export function DriverComplianceContactCards({
  driverUuid,
  companyUuid,
}: {
  driverUuid: string;
  /** The driver's company (`null` in the pool, `undefined` while it loads) — the home terminal's. */
  companyUuid?: string | null;
}) {
  const { data: compliance, isLoading: complianceLoading } = useDriverComplianceQuery(driverUuid);
  const { data: contact, isLoading: contactLoading } = useDriverEmergencyContactQuery(driverUuid);

  return (
    <div className="grid grid-cols-1 gap-1 md:grid-cols-3">
      <InfoGridCard
        icon={IconShield02}
        title="Compliance record"
        items={[
          ...withLoadingValues(complianceItems(compliance), complianceLoading),
          // Its own read (`/safety/drivers/{uuid}/home-terminal`) with its own
          // loading state, so it stays out of `withLoadingValues`.
          {
            label: "Home terminal",
            value: <DriverHomeTerminalField driverUuid={driverUuid} companyUuid={companyUuid} />,
            span: "full",
          },
        ]}
      />
      <InfoGridCard
        icon={IconPhone}
        title="Contact"
        items={withLoadingValues(contactItems(contact), contactLoading)}
      />
      <DriverTelegramCard driverUuid={driverUuid} />
    </div>
  );
}
