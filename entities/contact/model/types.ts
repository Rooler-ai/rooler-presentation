import type {
  OrgContactCreate,
  OrgContactRead,
  OrgContactUpdate,
  PersonContactCreate,
  PersonContactRead,
  PersonContactUpdate,
} from "@/shared/api/generated/models";

export type ContactKind = "person" | "org";

export type ContactSortDirection = "asc" | "desc";

export interface ContactsListParams {
  kind: ContactKind;
  owner_type?: string;
  owner_uuid?: string;
  page?: number;
  limit?: number;
  search?: string | null;
  is_active?: boolean | null;
  sort_by?: string;
  sort_dir?: ContactSortDirection;
}

export type CreateContactRequest = PersonContactCreate | OrgContactCreate;
export type UpdateContactRequest = PersonContactUpdate | OrgContactUpdate;

export type {
  PersonContactRead as PersonContact,
  OrgContactRead as OrgContact,
  PersonContactCreate as CreatePersonContactRequest,
  OrgContactCreate as CreateOrgContactRequest,
  PersonContactUpdate as UpdatePersonContactRequest,
  OrgContactUpdate as UpdateOrgContactRequest,
};
