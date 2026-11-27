import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("hr-meetings");

export const hrMeetingsKeys = {
  ...base,
  calendar: (scopeKey: QueryScope, startDate: string, endDate: string) =>
    base.sub(scopeKey, "calendar", startDate, endDate),
  candidateOptions: (scopeKey: QueryScope) => base.sub(scopeKey, "candidate-options"),
  userOptions: (scopeKey: QueryScope) => base.sub(scopeKey, "user-options"),
  connections: (scopeKey: QueryScope) => base.sub(scopeKey, "integration-connections"),
};
