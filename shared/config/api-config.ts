/**
 * HTTP client runtime config (base URL, timeouts, retries). No endpoint paths.
 */

import { env } from "./env";

export const API_CONFIG = {
  // Cookie-based auth: call API origin directly.
  // (Local dev against dev backend requires proper CORS + SameSite=None cookies on backend.)
  BASE_URL: env.baseUrl ?? "",

  TIMEOUT: 30000,

  RETRY_ATTEMPTS: 3,

  RETRY_DELAY: 1000,

  RETRY_STATUS_CODES: [408, 429] as const,

  ENABLE_LOGGING: String(process.env.NODE_ENV) === "development",
} as const;
