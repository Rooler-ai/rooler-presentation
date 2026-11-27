import {
  grossBoardSettingsGetGrossBoardSettings,
  grossBoardSettingsPutGrossBoardSettings,
} from "@/shared/api/generated/gross-board-settings/gross-board-settings";
import { companyUuidParams } from "@/shared/tenancy/company-uuid";

import type { GrossBoardSettings, UpdateGrossBoardSettingsRequest } from "../model/types";

/**
 * `GET /gross-boards/settings` — the targets are kept PER COMPANY. `companyUuid`
 * names whose; omitted, the backend uses the one selected company and answers
 * 422 ("… pass company_uuid to choose one") under several. `null` = that company
 * never saved any. The one wrapper — the store and `features/gross-board` both
 * call it (entities cannot import the feature).
 */
export const getGrossBoardSettings = (companyUuid?: string): Promise<GrossBoardSettings | null> =>
  grossBoardSettingsGetGrossBoardSettings(
    companyUuidParams(companyUuid, null),
  ) as unknown as Promise<GrossBoardSettings | null>;

/** `PUT /gross-boards/settings` — create or replace one company's targets (same rule as GET). */
export const putGrossBoardSettings = (
  data: UpdateGrossBoardSettingsRequest,
  companyUuid?: string,
): Promise<GrossBoardSettings> =>
  grossBoardSettingsPutGrossBoardSettings({
    ...data,
    ...companyUuidParams(companyUuid, null),
  } as never) as unknown as Promise<GrossBoardSettings>;
