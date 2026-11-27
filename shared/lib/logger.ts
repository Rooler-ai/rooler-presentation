/**
 * Thin wrapper around console + the monitoring adapter.
 *
 * Usage:
 *   import { logger } from "@shared/lib";
 *   logger.info("user logged in");
 *   logger.error(err);
 *   logger.captureException(err, { source: "ApiTokenSync" });
 *
 * Contract:
 * - `logger.error` and `logger.warn` always pass through (matches eslint
 *   `no-console: ["warn", { allow: ["warn", "error"] }]`).
 * - `logger.info` / `logger.debug` / `logger.log` silenced in production.
 * - `captureException` / `captureMessage` go to PostHog error tracking via
 *   `shared/lib/monitoring` (F009); `addBreadcrumb` is a dev-console trail
 *   (session replay carries the production story). Application code calls
 *   these — never the SDK directly (ESLint `no-restricted-imports` on
 *   `posthog-js`).
 */

import {
  breadcrumb,
  reportError,
  reportMessage,
  type BreadcrumbInput,
  type SeverityLevel,
} from "./monitoring";

type LogArgs = Parameters<typeof console.log>;

const isDev = typeof process !== "undefined" && process.env.NODE_ENV !== "production";

export const logger = {
  debug: (...args: LogArgs): void => {
    if (isDev) console.debug(...args);
  },
  log: (...args: LogArgs): void => {
    if (isDev) console.log(...args);
  },
  info: (...args: LogArgs): void => {
    if (isDev) console.info(...args);
  },
  warn: (...args: LogArgs): void => {
    console.warn(...args);
  },
  error: (...args: LogArgs): void => {
    console.error(...args);
  },
  /**
   * Reports an exception to PostHog (once per error object; `context` lands in
   * `extra`, scrubbed). Echoed to the console in dev so local debugging keeps
   * working without a DSN.
   */
  captureException: (error: unknown, context?: Record<string, unknown>): void => {
    if (isDev) console.error("[Monitoring]", error, context);
    reportError(error, context ? { extra: context } : {});
  },
  /** Warning-level message event for abnormal states that are not exceptions. */
  captureMessage: (
    message: string,
    context?: Record<string, unknown>,
    level: SeverityLevel = "warning",
  ): void => {
    if (isDev) console.warn("[Monitoring]", message, context);
    reportMessage(message, { level, ...(context ? { extra: context } : {}) });
  },
  /** Breadcrumb on the current scope — a step in the story attached to the next event. */
  addBreadcrumb: ({ category, message, data, level }: BreadcrumbInput): void => {
    breadcrumb(category, message, data, level);
  },
};
