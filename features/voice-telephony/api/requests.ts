import {
  voiceAiDeletePhoneNumber,
  voiceAiDeleteTrunk,
  voiceAiImportTwilioNumber,
  voiceAiListPhoneNumbers,
  voiceAiListTrunks,
  voiceAiRegisterTrunk,
  voiceAiUpdatePhoneNumber,
} from "@/shared/api/generated/voice-ai/voice-ai";

import type {
  ImportTwilioNumberRequest,
  PhoneNumberUpdate,
  RegisterTrunkRequest,
} from "../model/types";

export const voiceTelephonyApi = {
  listPhoneNumbers: () => voiceAiListPhoneNumbers(),
  importTwilioNumber: (data: ImportTwilioNumberRequest) => voiceAiImportTwilioNumber(data),
  updatePhoneNumber: (uuid: string, data: PhoneNumberUpdate) =>
    voiceAiUpdatePhoneNumber(uuid, data),
  deletePhoneNumber: (uuid: string) => voiceAiDeletePhoneNumber(uuid),

  listTrunks: () => voiceAiListTrunks(),
  registerTrunk: (data: RegisterTrunkRequest) => voiceAiRegisterTrunk(data),
  deleteTrunk: (uuid: string) => voiceAiDeleteTrunk(uuid),
};
