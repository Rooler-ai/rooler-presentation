import type { CitationSettingsRead, CitationSettingsUpdate } from "@/shared/api/generated/models";
import { CITATION_REMINDER_DAY_MAX, type CitationSettingsFormValues } from "@/shared/schemas";

type Values = CitationSettingsFormValues;

/** Reminder days as the backend keeps them: unique, largest first. */
export const normalizeReminderDays = (days: readonly number[]): number[] =>
  [...new Set(days)].sort((a, b) => b - a);

/** Business weekdays as the backend keeps them: unique, 0 (Mon) – 6 (Sun), ascending. */
export const normalizeWeekdays = (days: readonly number[]): number[] =>
  [...new Set(days)].filter((day) => day >= 0 && day <= 6).sort((a, b) => a - b);

/** Closed days as the backend keeps them: unique ISO dates, earliest first. */
export const normalizeClosedDays = (days: readonly string[]): string[] => [...new Set(days)].sort();

/** Adds or removes one weekday (0 = Mon). */
export const toggleWeekday = (days: readonly number[], day: number): number[] =>
  days.includes(day) ? days.filter((d) => d !== day) : normalizeWeekdays([...days, day]);

/** A read → the form. */
export const ticketSettingsToFormValues = (settings: CitationSettingsRead): Values => ({
  courtReminderDays: normalizeReminderDays(settings.court_reminder_days),
  pleadByReminderDays: normalizeReminderDays(settings.plead_by_reminder_days),
  courtDateMissingDays: settings.court_date_missing_days,
  resultReminderEveryDays: settings.result_reminder_every_days,
  seriousSpeedMph: settings.serious_speed_mph,
  convictionNoticeDays: settings.conviction_notice_days,
  defaultOwnerUserUuid: settings.default_owner?.uuid ?? null,
  likelyAction: settings.likely_action,
  noticesForNonCdl: settings.notices_for_non_cdl,
  businessWeekdays: normalizeWeekdays(settings.business_weekdays),
  observeFederalHolidays: settings.observe_federal_holidays,
  closedDays: normalizeClosedDays(settings.closed_days ?? []),
});

const sameList = <T>(left: readonly T[], right: readonly T[]) =>
  left.length === right.length && left.every((item, index) => item === right[index]);

const sameDays = (a: readonly number[], b: readonly number[]) =>
  sameList(normalizeReminderDays(a), normalizeReminderDays(b));

/**
 * The PUT body: only the fields that differ from the read (the backend keeps
 * a field left out). A cleared default owner is sent as
 * `default_owner_user_uuid: null`. `{}` = nothing to save.
 */
export const ticketSettingsFormValuesToBody = (
  values: Values,
  settings: CitationSettingsRead,
): CitationSettingsUpdate => {
  const loaded = ticketSettingsToFormValues(settings);
  const body: CitationSettingsUpdate = {};
  if (!sameDays(values.courtReminderDays, loaded.courtReminderDays)) {
    body.court_reminder_days = normalizeReminderDays(values.courtReminderDays);
  }
  if (!sameDays(values.pleadByReminderDays, loaded.pleadByReminderDays)) {
    body.plead_by_reminder_days = normalizeReminderDays(values.pleadByReminderDays);
  }
  if (values.courtDateMissingDays !== loaded.courtDateMissingDays) {
    body.court_date_missing_days = values.courtDateMissingDays;
  }
  if (values.resultReminderEveryDays !== loaded.resultReminderEveryDays) {
    body.result_reminder_every_days = values.resultReminderEveryDays;
  }
  if (values.seriousSpeedMph !== loaded.seriousSpeedMph) {
    body.serious_speed_mph = values.seriousSpeedMph;
  }
  if (values.convictionNoticeDays !== loaded.convictionNoticeDays) {
    body.conviction_notice_days = values.convictionNoticeDays;
  }
  if (values.defaultOwnerUserUuid !== loaded.defaultOwnerUserUuid) {
    body.default_owner_user_uuid = values.defaultOwnerUserUuid;
  }
  if (values.likelyAction !== loaded.likelyAction) body.likely_action = values.likelyAction;
  if (values.noticesForNonCdl !== loaded.noticesForNonCdl) {
    body.notices_for_non_cdl = values.noticesForNonCdl;
  }
  if (!sameList(normalizeWeekdays(values.businessWeekdays), loaded.businessWeekdays)) {
    body.business_weekdays = normalizeWeekdays(values.businessWeekdays);
  }
  if (values.observeFederalHolidays !== loaded.observeFederalHolidays) {
    body.observe_federal_holidays = values.observeFederalHolidays;
  }
  if (!sameList(normalizeClosedDays(values.closedDays), loaded.closedDays)) {
    body.closed_days = normalizeClosedDays(values.closedDays);
  }
  return body;
};

/** A typed chip as a reminder day, or `null` unless it's a whole number from 1 to 120. */
export const parseReminderDay = (text: string): number | null => {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const day = Number(trimmed);
  return day >= 1 && day <= CITATION_REMINDER_DAY_MAX ? day : null;
};
