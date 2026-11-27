import { toIsoDate } from "@/shared/lib/format";

/**
 * The years a date-of-birth picker offers: `DateField`'s calendar starts at
 * 2000 unless given a floor, which hides every working driver's birth year.
 */
export const DATE_OF_BIRTH_MIN = "1940-01-01";

/** No one is born after today. */
export const dateOfBirthMax = (now: Date = new Date()) => toIsoDate(now);
