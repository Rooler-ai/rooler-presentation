import type { BodyUserReportsSubmitUserReport } from "@/shared/api/generated/models";

/** The dialog's kinds → the service's `kind` values. */
export type FeedbackKind = "bug" | "feature" | "general";

const SERVICE_KIND: Record<FeedbackKind, string> = {
  bug: "bug",
  feature: "feature_request",
  general: "other",
};

/** The limits `POST /user-reports` enforces (422 / 413 / 415 past them). */
export const USER_REPORT_MAX_FILES = 5;
export const USER_REPORT_MAX_FILE_MB = 25;
export const USER_REPORT_ACCEPT =
  "image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm,video/quicktime,.txt,.log,.json,.pdf";

/** What the page knows about itself when the user writes in — the report's context columns. */
export interface ReportContext {
  pageUrl: string | null;
  appVersion: string | null;
  buildId: string | null;
  userAgent: string | null;
  viewport: string | null;
  posthogSessionId: string | null;
  clientErrors: readonly string[];
}

/**
 * The page's own context: url, build, browser and window size from the
 * browser; the session replay id and the last caught errors from the caller
 * (the PostHog SDK and the error-reporting layer, which this pure module does
 * not import). Server-side everything is null.
 */
export const collectReportContext = (input: {
  posthogSessionId: string | null;
  clientErrors: readonly string[];
}): ReportContext => {
  const browser = typeof window !== "undefined";
  return {
    pageUrl: browser ? window.location.href : null,
    appVersion: process.env.NEXT_PUBLIC_RELEASE_VERSION ?? null,
    buildId: process.env.NEXT_PUBLIC_BUILD_ID ?? null,
    userAgent: browser ? navigator.userAgent : null,
    viewport: browser ? `${window.innerWidth}x${window.innerHeight}` : null,
    posthogSessionId: input.posthogSessionId,
    clientErrors: input.clientErrors,
  };
};

/**
 * The multipart body of `POST /user-reports` (BAC-455): the text and kind,
 * the files, the page context (`client_errors` as a JSON array, omitted when
 * empty) and, under several selected companies, the company the report is
 * filed under (the backend defaults to the one selected company and 422s
 * without one otherwise).
 */
export const buildUserReportBody = (input: {
  message: string;
  kind: FeedbackKind;
  files: readonly File[];
  companyUuid: string | null | undefined;
  context: ReportContext;
}): BodyUserReportsSubmitUserReport => {
  const { context } = input;
  return {
    message: input.message.trim(),
    kind: SERVICE_KIND[input.kind],
    page_url: context.pageUrl,
    app_version: context.appVersion,
    build_id: context.buildId,
    user_agent: context.userAgent,
    viewport: context.viewport,
    posthog_session_id: context.posthogSessionId,
    client_errors: context.clientErrors.length > 0 ? JSON.stringify(context.clientErrors) : null,
    ...(input.files.length > 0 ? { files: [...input.files] } : {}),
    ...(input.companyUuid ? { company_uuid: input.companyUuid } : {}),
  };
};
