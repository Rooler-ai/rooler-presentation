"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { EntitySelect } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import {
  useDriverHomeTerminalQuery,
  useSetDriverHomeTerminalMutation,
} from "../../../hooks/use-driver-home-terminal";

/**
 * "Home terminal" — the company site (`home_terminal` role) the driver works
 * from. Sets in place, like the rail's Tags: picking a site writes it at once
 * (`driver:update`), "None" clears the choice. With no choice the company's
 * only home-terminal site stands in (`is_default`), and the row says so.
 *
 * `companyUuid` is the driver's company: the picker lists that company's
 * sites, and a pool driver (`null`) has no terminal to read or set.
 */
export function DriverHomeTerminalField({
  driverUuid,
  companyUuid,
}: {
  driverUuid: string;
  /** `undefined` while the driver loads; `null` = in the unassigned pool. */
  companyUuid: string | null | undefined;
}) {
  const canUpdate = useCan(PERMISSIONS.DRIVER_UPDATE);
  const query = useDriverHomeTerminalQuery(driverUuid, { enabled: Boolean(companyUuid) });
  const mutation = useSetDriverHomeTerminalMutation(driverUuid);

  if (companyUuid === null) {
    return <span className="text-label-tertiary">Assign the driver to a company first.</span>;
  }
  if (companyUuid === undefined || query.isPending) {
    return (
      <span className="flex h-5 items-center" aria-hidden>
        <Skeleton className="h-3.5 w-24" />
      </span>
    );
  }
  if (query.isError) {
    return <span className="text-label-tertiary">Could not load.</span>;
  }

  const terminal = query.data.terminal ?? null;
  const chosenUuid = query.data.is_default ? null : (terminal?.uuid ?? null);
  const defaultNote =
    query.data.is_default && terminal ? (
      <span className="text-xs text-label-tertiary">Company default</span>
    ) : null;

  if (!canUpdate) {
    return (
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate">{terminal?.name ?? "---"}</span>
        {defaultNote}
      </span>
    );
  }

  return (
    <span className="flex min-w-0 flex-col gap-1">
      <EntitySelect
        entityType="site"
        params={{ role: "home_terminal", companyUuid }}
        value={chosenUuid}
        onChange={(uuid) => {
          if (uuid === chosenUuid) return;
          mutation.mutate(uuid ?? null);
        }}
        // A default stands in for "none chosen": show its name, not a blank.
        placeholder={terminal?.name ?? "Pick a home terminal"}
        allowNone
        disabled={mutation.isPending}
      />
      {defaultNote}
    </span>
  );
}
