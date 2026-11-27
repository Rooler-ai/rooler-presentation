import { ediGetEdiStatusSnapshot } from "@/shared/api/generated/edi/edi";
import type { EdiStatusRead } from "@/shared/api/generated/models";

/**
 * The status snapshot is kept per company: `companyUuid` names it (callers
 * run only while one company is resolved — `EdiLanding` / the one-company
 * branch of `EdiWorkspaceGate`) — the backend 422s without it under several.
 */
export const getEdiStatus = (companyUuid: string): Promise<EdiStatusRead> =>
  ediGetEdiStatusSnapshot({ company_uuid: companyUuid });

export const ediStatusApi = { getEdiStatus };
