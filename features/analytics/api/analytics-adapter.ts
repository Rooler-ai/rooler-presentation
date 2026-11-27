/**
 * THE single swap point between the dashboard and its data source.
 *
 * Backed by the typed analytics endpoints (`./api-adapter`) since 2026-08-10;
 * the seeded-mock era adapter lived in `./mock-data` (deleted — see git
 * history if a local playground is ever needed). Hooks and widgets consume
 * the domain DTOs only and must not change when the source does.
 */

import type { AnalyticsAdapter } from "../model/types";
import { apiAnalyticsAdapter } from "./api-adapter";

export type { AnalyticsAdapter } from "../model/types";

export const analyticsAdapter: AnalyticsAdapter = apiAnalyticsAdapter;
