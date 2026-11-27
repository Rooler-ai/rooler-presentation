import "axios";

declare module "axios" {
  export interface AxiosRequestConfig {
    /** Do not run 401 → refresh for this call (login, logout, public auth). */
    skipAuthRefresh?: boolean;
    /** Internal: retried after refresh or network retry (axios client). */
    _retry?: boolean;
    _retryCount?: number;
  }

  // Same type parameters as axios's own `class AxiosError<T, D>` — declaration
  // merging requires them to match exactly.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export interface AxiosError<T = unknown, D = any> {
    /** Backend correlation id (`x-request-id` response header), read by the response interceptor (F036). */
    requestId?: string;
    /** The 401 → token-refresh wait ran out; the caller received the ORIGINAL 401 (F013). */
    authRefreshTimedOut?: boolean;
  }
}
