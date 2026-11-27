/**
 * Company-wide hiring schedule — TanStack Query key factory
 * (`GET /hr/hiring/events`, docs/guides/hr/02b-orientation-and-road-test-events.md).
 */
import { createQueryKeys } from "@/shared/api/create-query-keys";

export const hrHiringScheduleKeys = createQueryKeys("hr-hiring-schedule");
