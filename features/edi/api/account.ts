import { ediGetEdiAccount, ediSyncAccountRelationships } from "@/shared/api/generated/edi/edi";
import type { EdiAccountRead, RelationshipSyncResult } from "@/shared/api/generated/models";

/** The company's EDI identity — one account per company, named by `companyUuid`. */
export const getEdiAccount = (companyUuid: string): Promise<EdiAccountRead> =>
  ediGetEdiAccount({ company_uuid: companyUuid });

/** Idempotent — a double-click just re-runs the same upsert. */
export const syncEdiAccountRelationships = (companyUuid: string): Promise<RelationshipSyncResult> =>
  ediSyncAccountRelationships({ company_uuid: companyUuid });

export const ediAccountApi = { getEdiAccount, syncEdiAccountRelationships };
