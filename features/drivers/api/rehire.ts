import { driversListDriverEmployments } from "@/shared/api/generated/drivers/drivers";
import { hrDriversRehireCompanyDriver } from "@/shared/api/generated/hr-drivers/hr-drivers";
import type {
  DriverEmploymentRead,
  DriverRehire,
  DriverRehireResult,
} from "@/shared/api/generated/models";

/** Rehire requests — the adapter between the rehire hooks and the generated client. */
export const driverRehireApi = {
  /**
   * The driver's newest stint at an accessible company (`GET
   * /drivers/{uuid}/employments`, newest first), `null` when they never had
   * one — which is what separates an ex-employee (Rehire) from a pool driver
   * who was never hired (Assign).
   */
  lastEmployment: async (driverUuid: string): Promise<DriverEmploymentRead | null> => {
    const page = await driversListDriverEmployments(driverUuid, {
      sort: "started_on:desc",
      limit: 1,
    });
    return page.items?.[0] ?? null;
  },

  rehire: (driverUuid: string, body: DriverRehire): Promise<DriverRehireResult> =>
    hrDriversRehireCompanyDriver(driverUuid, body),
};
