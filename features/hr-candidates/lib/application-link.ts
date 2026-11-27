import {
  LinkChannel,
  PositionType,
  type ApplicationLinkRead,
  type CaseDetailRead,
  type LinkDelivery,
} from "@/shared/api/generated/models";
import { formatDate, formatDateTime } from "@/shared/lib/format";

import type { CandidateApplication } from "../model/candidate-application";

/**
 * Where the driver's application stands, in one line for the application
 * step: "Signed Oct 12, 2026", "In progress · 40% done · link sent Oct 10,
 * 2026", "Link sent Oct 10, 2026 · not started", "Link not sent yet". The read
 * carries no "opened" mark — an opened link shows once the driver authorizes
 * sharing and a draft exists.
 */
export function applicationLinkStatus(application: CandidateApplication): string {
  const sentAt = application.sidebar.app_link_sent_at;
  const sent = sentAt ? `link sent ${formatDate(sentAt)}` : null;

  if (application.source === "signed") {
    const signedAt = application.version?.signed_at;
    const signed = signedAt ? `Signed ${formatDate(signedAt)}` : "Signed";
    return application.newer_draft ? `${signed} · changes in progress` : signed;
  }
  if (application.source === "draft") {
    const percent = application.draft_progress?.percent;
    return ["In progress", percent === undefined ? null : `${percent}% done`, sent]
      .filter(Boolean)
      .join(" · ");
  }
  return sentAt ? `Link sent ${formatDate(sentAt)} · not started` : "Link not sent yet";
}

const CHANNEL_LABEL: Record<string, string> = { sms: "Text", email: "Email" };

const SKIP_REASON: Record<string, string> = {
  no_phone: "no phone number on file",
  no_email: "no email on file",
  sms_opt_out: "the driver opted out of texts",
  email_bounced: "their email bounced",
};

const deliveryLine = (delivery: LinkDelivery): string => {
  const channel = CHANNEL_LABEL[delivery.channel] ?? delivery.channel;
  switch (delivery.status) {
    case "sent":
      return `${channel} sent`;
    case "queued":
      return delivery.scheduled_for
        ? `${channel} queued for ${formatDateTime(delivery.scheduled_for)} (quiet hours)`
        : `${channel} queued (quiet hours)`;
    case "skipped":
      return `${channel} not sent: ${SKIP_REASON[delivery.reason ?? ""] ?? delivery.reason ?? "skipped"}`;
    default:
      return `${channel} failed`;
  }
};

/**
 * The toast after "Send application link": one line per channel, a warning
 * when nothing went out or was queued.
 */
export function describeLinkDeliveries(link: ApplicationLinkRead): {
  tone: "success" | "warning";
  message: string;
} {
  const deliveries = link.deliveries ?? [];
  const reached = deliveries.some((d) => d.status === "sent" || d.status === "queued");
  return {
    tone: reached ? "success" : "warning",
    message: deliveries.length
      ? deliveries.map(deliveryLine).join(" · ")
      : "Application link created",
  };
}

export const POSITION_TYPE_LABEL: Record<PositionType, string> = {
  [PositionType.company_driver]: "Company driver",
  [PositionType.owner_operator]: "Owner-operator",
  [PositionType.lease_operator]: "Lease operator",
};

/** What a driver's application accepts: every position type. */
const DRIVER_POSITION_TYPES: PositionType[] = Object.values(PositionType);

/**
 * The Driver type select's options: the three driver positions, plus the
 * case's own value when it is none of them (one the client doesn't know yet)
 * so the select shows what the case holds instead of a blank.
 */
export function driverTypeOptions(current: string | null | undefined): {
  value: string;
  label: string;
}[] {
  const options: { value: string; label: string }[] = DRIVER_POSITION_TYPES.map((type) => ({
    value: type,
    label: POSITION_TYPE_LABEL[type],
  }));
  if (current && !options.some((option) => option.value === current)) {
    options.push({
      value: current,
      label: POSITION_TYPE_LABEL[current as PositionType] ?? current,
    });
  }
  return options;
}

/** The send's channels to start from: text with a phone on file, email with an email. */
export const defaultLinkChannels = (
  hiringCase: Pick<CaseDetailRead, "phone" | "email"> | undefined,
): LinkChannel[] => [
  ...(hiringCase?.phone ? [LinkChannel.sms] : []),
  ...(hiringCase?.email ? [LinkChannel.email] : []),
];
