import { AxiosRequestConfig } from "axios";
import { apiClient } from "./client";

/**
 * Custom request instance wrapper for Orval.
 * Routes all generated API requests through our configured `apiClient` (handling tokens, company ID, and retries).
 */
export const customInstance = <T>(
  config: AxiosRequestConfig,
  options?: AxiosRequestConfig
): Promise<T> => {
  let { url } = config;
  if (url && url.startsWith("/api/v1")) {
    url = url.replace(/^\/api\/v1/, "") || "/";
  }

  return apiClient({
    ...config,
    ...options,
    url,
  }).then((response) => response.data);
};
