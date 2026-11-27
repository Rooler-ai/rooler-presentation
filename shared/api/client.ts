/**
 * PRESENTATION STAND-IN for the app's `shared/api/client.ts`.
 * Same export (`apiClient`), but requests never leave the browser: the axios
 * adapter answers from recorded, masked API responses (see `mock/adapter.ts`).
 * Every generated API function and every feature hook goes through here, so the
 * app's real components render recorded data unchanged.
 */
import axios, { type AxiosInstance } from "axios";
import { mockAdapter } from "@/mock/adapter";

export const apiClient: AxiosInstance = axios.create({
  baseURL: "",
  timeout: 30_000,
  headers: { "Content-Type": "application/json" },
  paramsSerializer: { indexes: null },
  adapter: mockAdapter,
});

export { setGlobalAccessToken as setAccessToken, setOnRefreshListener } from "./auth-token";
