/**
 * A truck's scores (docs/guides/tasks/handoff/scores-frontend-handoff.md):
 * truck health (`GET /trucks/{uuid}/health-score`, `truck:read` +
 * `truck_score:read`) and the unit score, beta (`GET /units/{uuid}/score`,
 * behind the `unit-score` feature, `truck_score:read` + `driver_score:read` +
 * `inspection:read`); their mapping onto the shared `ScoreBreakdownView`
 * (`@/shared/ui/score-breakdown`) and `TruckScorePill`, the truck header's
 * pill with both in its hover card. No realtime event covers either.
 */
export * from "./hooks";
export * from "./lib";
export * from "./ui";
export { truckHealthScoreKeys, unitScoreKeys } from "./api";
