import { format, isValid, parseISO } from "date-fns";

import {
  DOCUMENT_REQUEST_STATUS_META,
  DOCUMENT_REQUESTS_TABS,
  type DocumentRequestStatusMeta,
  type DocumentRequestsTab,
} from "../model/status";

const CHANNEL_LABELS: Record<string, string> = {
  sms: "Text",
  email: "Email",
  telegram: "Telegram",
};

/** `["sms", "email"]` → "Text, Email"; unknown channels humanized; none → null. */
export const formatChannels = (channels: readonly string[] | null | undefined): string | null => {
  const labels = (channels ?? []).map(
    (channel) => CHANNEL_LABELS[channel] ?? channel.replace(/_/g, " "),
  );
  return labels.length > 0 ? labels.join(", ") : null;
};

/** An ISO timestamp as "Oct 26, 2026"; null / unparsable → null. */
export const formatRequestDate = (iso: string | null | undefined): string | null => {
  if (!iso) return null;
  const date = parseISO(iso);
  return isValid(date) ? format(date, "MMM d, yyyy") : null;
};

/** Pill label + colour for a status; an unknown one reads as its humanized value. */
export const documentRequestStatusMeta = (status: string): DocumentRequestStatusMeta =>
  DOCUMENT_REQUEST_STATUS_META[status as keyof typeof DOCUMENT_REQUEST_STATUS_META] ?? {
    label: status ? status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ") : "—",
    className: "text-label-secondary",
  };

export const isDocumentRequestsTab = (value: string | null): value is DocumentRequestsTab =>
  DOCUMENT_REQUESTS_TABS.some((tab) => tab.value === value);

/** The `filters` JSON a tab contributes (`null` for All). */
export const documentRequestsTabFilter = (tab: DocumentRequestsTab): string | undefined => {
  const status = DOCUMENT_REQUESTS_TABS.find((entry) => entry.value === tab)?.status;
  return status ? JSON.stringify({ status: { $eq: status } }) : undefined;
};

/** Only an open request can be cancelled (received / cancelled are final). */
export const canCancelDocumentRequest = (status: string): boolean => status === "requested";

/** The candidate page of the case a request belongs to. */
/** App-relative — `ScopedLink` / `useScopedRouter` add the organization. */
export const candidateHref = (hiringCaseUuid: string): string => `/hr/candidates/${hiringCaseUuid}`;
