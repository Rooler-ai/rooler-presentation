"use client";

import { useQuery } from "@tanstack/react-query";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { isAxiosError } from "axios";

import { useScopeKey } from "@/shared/tenancy";
import { accountingDriverContractsListContracts } from "@/shared/api/generated/accounting-driver-contracts/accounting-driver-contracts";
import { contactsGetContact } from "@/shared/api/generated/contacts/contacts";
import { fuelCardsList } from "@/shared/api/generated/fuel-cards/fuel-cards";
import type {
  DriverContractRead,
  FuelCardRead,
  OrgContactRead,
  PersonContactRead,
} from "@/shared/api/generated/models";
import { isUuid } from "@/shared/lib/uuid";

import { driversKeys } from "../api/query-keys";

const byDriverFilter = (driverUuid: string) =>
  JSON.stringify({ "driver.uuid": { $eq: driverUuid } });

/** Fuel cards expose the assignment as `current_driver`, not `driver`. */
const byCurrentDriverFilter = (driverUuid: string) =>
  JSON.stringify({ "current_driver.uuid": { $eq: driverUuid } });

/**
 * The driver's governing contract for the detail page's Contract card: the
 * active one when it exists, otherwise the most recent.
 */
export function useDriverActiveContractQuery(driverUuid: string | null) {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.DRIVER_CONTRACTS_READ);
  const scopeKey = useScopeKey();
  const enabled = canRead && Boolean(scopeKey) && isUuid(driverUuid);

  return useQuery({
    queryKey: driversKeys.contract(scopeKey, driverUuid ?? "none"),
    queryFn: async (): Promise<DriverContractRead | null> => {
      const page = await accountingDriverContractsListContracts({
        filters: byDriverFilter(driverUuid!),
        sort: "created_at:desc",
        limit: 20,
      });
      const rows = page.items ?? [];
      return rows.find((contract) => contract.is_active) ?? rows[0] ?? null;
    },
    enabled,
  });
}

/**
 * The driver's emergency contact for the Main tab's Contact card. The contacts
 * endpoint is addressed by the DRIVER's uuid (backend maps it to the linked
 * contact); "no contact recorded yet" now answers 200 with a null body
 * (BAC-316). The 404 branch is legacy, kept for the transition period.
 */
export function useDriverEmergencyContactQuery(driverUuid: string | null) {
  const canRead = useCan(PERMISSIONS.CONTACT_READ);
  const scopeKey = useScopeKey();
  const enabled = canRead && Boolean(scopeKey) && isUuid(driverUuid);

  return useQuery({
    queryKey: driversKeys.emergencyContact(scopeKey, driverUuid ?? "none"),
    queryFn: async (): Promise<PersonContactRead | OrgContactRead | null> => {
      try {
        return (await contactsGetContact(driverUuid!)) ?? null;
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) return null;
        throw error;
      }
    },
    enabled,
  });
}

/** The fuel card currently assigned to the driver (null when none is). */
export function useDriverFuelCardQuery(driverUuid: string | null) {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.FUEL_CARD_READ);
  const scopeKey = useScopeKey();
  const enabled = canRead && Boolean(scopeKey) && isUuid(driverUuid);

  return useQuery({
    queryKey: driversKeys.fuelCard(scopeKey, driverUuid ?? "none"),
    queryFn: async (): Promise<FuelCardRead | null> => {
      const page = await fuelCardsList({ filters: byCurrentDriverFilter(driverUuid!), limit: 1 });
      return page.items?.[0] ?? null;
    },
    enabled,
  });
}
