import { createQueryKeys } from "@/shared/api/create-query-keys";

const phoneNumbers = createQueryKeys("voice-phone-numbers");
const trunks = createQueryKeys("voice-trunks");

export const voiceTelephonyKeys = {
  phoneNumbers: phoneNumbers.all,
  trunks: trunks.all,
};
