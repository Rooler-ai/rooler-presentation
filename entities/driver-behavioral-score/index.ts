/**
 * Driver behavioral score and reviews (docs/guides/tasks/handoff/scores-frontend-handoff.md)
 * — `GET /drivers/{uuid}/behavioral-score` behind `driver:read` +
 * `driver_score:read`, its mapping onto the shared `ScoreBreakdownView`
 * (`@/shared/ui/score-breakdown`), the driver's reviews (`GET` / `POST
 * /drivers/{uuid}/reviews`) and the "Add review" dialog. The driver page header
 * puts the behavioral part on a tab of the safety score pill's hover card; the
 * reviews are a table on the page's HR tab. Hired
 * drivers only: a pool driver answers 404 and reads as "no score".
 * No realtime event covers these; a new review refetches the score and list.
 */
export * from "./hooks";
export * from "./lib";
export * from "./ui";
export { driverBehavioralScoreKeys } from "./api";
