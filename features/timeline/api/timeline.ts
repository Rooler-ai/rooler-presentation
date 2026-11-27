import { eventLogsGetEventLogs } from "@/shared/api/generated/event-logs/event-logs";
import type {
  EventLogListResponse as EventLogsListResponse,
  EventLogsGetEventLogsParams as EventLogsListParams,
} from "@/shared/api/generated/models";

export type { EventLogsListResponse, EventLogsListParams };

export const timelineApi = {
  list: (params: EventLogsListParams): Promise<EventLogsListResponse> =>
    eventLogsGetEventLogs(params),
};
