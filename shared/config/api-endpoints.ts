/** Runtime HTTP client settings — canonical in `shared/config`. */
export { API_CONFIG } from "@/shared/config";

/**
 * Hand-written endpoint paths — ONLY for endpoints the orval-generated client
 * cannot express (auth bootstrap, SSE/streams, form-data uploads).
 * New endpoints must come from the generated client, not from this file.
 */
export const API_ENDPOINTS = {
  /**
   * Only the two the SERVER fetches by hand (`shared/auth/fetch-*-server.ts`:
   * raw `fetch` with the AuthKit token, no axios on the server). The client
   * calls the generated `authentication*` functions.
   */
  AUTH: {
    /** Bootstrap: user, organization, one org-wide role + permissions, accessible companies with their features (`MeOrgContextResponse`). */
    ME_CONTEXT: "/auth/me/context",
    /** Bearer-only: every organization the account is an active member of (`MeOrganizationItem[]`) — the org switcher and the session switch. */
    ME_ORGANIZATIONS: "/auth/me/organizations",
  },
  LOADS: {
    LIST: "/loads",
    DETAIL: (uuid: string) => `/loads/${uuid}`,
    CREATE: "/loads",
    CREATE_AUTO: "loads/auto",
    UPDATE: (uuid: string) => `/loads/${uuid}`,
    DELETE: (uuid: string) => `/loads/${uuid}`,
    CHANGE_STATUS: (uuid: string) => `/loads/${uuid}/change-status`,
    CREATE_AUTO_TELEGRAM: "/loads/auto/telegram",
    SYNC: (uuid: string) => `/loads/${uuid}/sync`,
  },
  SAFETY_CLAIMS: {
    LIST: "/safety/claims",
    CREATE: "/safety/claims",
    DETAIL: (uuid: string) => `/safety/claims/${uuid}`,
    UPDATE: (uuid: string) => `/safety/claims/${uuid}`,
    DELETE: (uuid: string) => `/safety/claims/${uuid}`,
  },
  SAFETY_COMPLIANCE: {
    OWNER_TYPES: "/safety/compliance/owner-types",
    FOLDERS: "/safety/compliance/folders",
    FOLDER_FILES: (folderUuid: string) => `/safety/compliance/folders/${folderUuid}/files`,
    FILE: (fileUuid: string) => `/safety/compliance/files/${fileUuid}`,
    AGENDA: "/safety/compliance/agenda",
  },
  EXPORTS: {
    TABLES: "/exports/tables",
    CREATE_JOB: (tableKey: string) => `/exports/tables/${tableKey}`,
    JOB_STREAM: (jobUuid: string) => `/exports/jobs/${jobUuid}/stream`,
  },
} as const;
