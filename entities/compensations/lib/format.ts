import { titleCase } from "@/shared/lib/format";

/** snake_case enum value → "Title Case" (— when missing). */
export const formatCompensationEnumLabel = (value: string | null | undefined): string =>
  value ? titleCase(value) : "—";
