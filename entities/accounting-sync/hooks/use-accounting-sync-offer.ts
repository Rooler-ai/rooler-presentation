import {
  accountingSystemName,
  isAccountingSyncOffered,
  type AccountingSyncState,
} from "../model/accounting-sync";
import { useAccountingSyncTargets } from "./use-accounting-sync-targets";

export interface AccountingSyncOffer {
  /** Whether the document gets a Sync button at all. */
  offered: boolean;
  /** "QuickBooks" — what the document's status pill and notices call the system. */
  systemName: string;
}

interface AccountingSyncOfferInput {
  /** The company the document belongs to; `undefined` while the document loads. */
  companyUuid: string | null | undefined;
  /** The document's `accounting_sync`. */
  sync: AccountingSyncState | null | undefined;
}

/**
 * Should this document offer its Sync button, and what is the system called?
 *
 * The rule is `isAccountingSyncOffered`; this hook gathers its facts from the
 * sync targets — whether the document's company has an accounting connection.
 * The update permission of the document itself is the caller's to check.
 */
export const useAccountingSyncOffer = ({
  companyUuid,
  sync,
}: AccountingSyncOfferInput): AccountingSyncOffer => {
  const { platforms, isLoading, isError } = useAccountingSyncTargets();
  const platform = companyUuid
    ? platforms.find((candidate) =>
        candidate.companies.some((company) => company.uuid === companyUuid),
      )
    : undefined;

  return {
    offered: isAccountingSyncOffered({
      hasRecord: Boolean(sync),
      documentLoaded: companyUuid !== undefined,
      connection: isError ? "unknown" : isLoading ? "loading" : platform ? "connected" : "none",
    }),
    systemName: sync?.provider_key
      ? accountingSystemName(sync.provider_key)
      : (platform?.systemName ?? accountingSystemName()),
  };
};
