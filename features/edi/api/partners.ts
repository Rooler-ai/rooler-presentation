import {
  ediDeleteEdiPartner,
  ediDeleteEdiPartnerLogo,
  ediEdiPartnersQueryConfig,
  ediGetEdiPartner,
  ediGetEdiPartnerCapabilities,
  ediLinkPartnerBroker,
  ediListEdiPartners,
  ediUpdateEdiPartner,
  ediUploadEdiPartnerLogo,
} from "@/shared/api/generated/edi/edi";
import type {
  EdiListEdiPartnersParams,
  EdiPartnerCapabilityRead,
  EdiPartnerDetailRead,
  EdiPartnerRead,
  EdiPartnerUpdate,
  LinkBrokerRequest,
  PageEdiPartnerRead,
} from "@/shared/api/generated/models";

export const listEdiPartners = (params?: EdiListEdiPartnersParams): Promise<PageEdiPartnerRead> =>
  ediListEdiPartners(params);

export const getEdiPartnersQueryConfig = () => ediEdiPartnersQueryConfig();

export const getEdiPartner = (uuid: string): Promise<EdiPartnerDetailRead> =>
  ediGetEdiPartner(uuid);

export const getEdiPartnerCapabilities = (uuid: string): Promise<EdiPartnerCapabilityRead[]> =>
  ediGetEdiPartnerCapabilities(uuid);

export const updateEdiPartner = (uuid: string, data: EdiPartnerUpdate): Promise<EdiPartnerRead> =>
  ediUpdateEdiPartner(uuid, data);

/** Resolve an unmapped partner onto a Rooler broker — a null uuid unlinks. */
export const linkEdiPartnerBroker = (
  uuid: string,
  data: LinkBrokerRequest,
): Promise<EdiPartnerRead> => ediLinkPartnerBroker(uuid, data);

/** Soft delete — the ledger keeps its `partner_id` so history stays readable. */
export const deleteEdiPartner = (uuid: string): Promise<void> => ediDeleteEdiPartner(uuid);

/**
 * The partner's mark (BAC-381). Multipart, field `logo`, and the answer is the
 * partner with `logo_url` filled in — a second upload replaces the first.
 */
export const uploadEdiPartnerLogo = (uuid: string, logo: File): Promise<EdiPartnerRead> =>
  ediUploadEdiPartnerLogo(uuid, { logo });

/** Idempotent: a partner with no logo still answers 204, so no pre-check. */
export const deleteEdiPartnerLogo = (uuid: string): Promise<void> => ediDeleteEdiPartnerLogo(uuid);

export const ediPartnersApi = {
  listEdiPartners,
  getEdiPartnersQueryConfig,
  getEdiPartner,
  getEdiPartnerCapabilities,
  updateEdiPartner,
  linkEdiPartnerBroker,
  deleteEdiPartner,
  uploadEdiPartnerLogo,
  deleteEdiPartnerLogo,
};
