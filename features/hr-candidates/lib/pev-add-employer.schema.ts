import { z } from "zod";

/**
 * The months worked as the form holds them: a start and an end month as
 * `YYYY-MM` ("" = not picked), or "present" for a job the driver still has.
 * Employment dates are month-level — there is no day to pick.
 */
export type PevDatesWorkedInput = {
  from: string;
  to: string;
  present: boolean;
};

const MONTH_ABBR = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const YEAR_MONTH = /^(\d{4})-(\d{2})$/;

/** `2024-03` → "Mar 2024"; anything else → "". */
export const formatPevMonth = (value: string): string => {
  const match = YEAR_MONTH.exec(value);
  const month = match ? MONTH_ABBR[Number(match[2]) - 1] : undefined;
  return match && month ? `${month} ${match[1]}` : "";
};

/**
 * The range as the backend writes it (`pev_rules.months_text`): "Apr 2020 –
 * Jan 2024", or "Apr 2020 – present" — an en dash between spaces, which its
 * `parse_period` reads back into months for the dates match.
 */
export const formatPevDatesWorked = ({ from, to, present }: PevDatesWorkedInput): string => {
  const start = formatPevMonth(from);
  if (!start) return "";
  const end = present ? "present" : formatPevMonth(to);
  return end ? `${start} – ${end}` : start;
};

/**
 * Start required; an end month no earlier than the start, or "present". The
 * checks sit on the field itself (an empty path), so they show with the other
 * fields' messages in one round, under the picker.
 */
const datesWorkedSchema = z
  .object({
    from: z.string(),
    to: z.string(),
    present: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (!formatPevMonth(value.from)) {
      ctx.addIssue({ code: "custom", message: "Pick the month they started." });
      return;
    }
    if (value.present) return;
    if (!formatPevMonth(value.to)) {
      ctx.addIssue({
        code: "custom",
        message: "Pick the month they left, or mark it present.",
      });
      return;
    }
    // `YYYY-MM` sorts as text.
    if (value.to < value.from)
      ctx.addIssue({ code: "custom", message: "The end can't be before the start." });
  });

/**
 * "Add and send request" (Figma 5588:83281): the employer the application
 * missed, where to send the request, and the months worked. The request goes
 * out by itself once the driver signs a release naming the employer, so it
 * needs somewhere to go — the safety contact's email. The messages are the
 * backend's (`check_new_employer`). The months go as the backend's `dates_text`
 * ("Jan 2024 – Mar 2024", `formatPevDatesWorked` at send): the create body
 * has no structured date fields.
 */
export const pevAddEmployerSchema = z.object({
  employer_name: z.string().trim().min(1, "Enter the employer’s name."),
  contact_email: z
    .string()
    .trim()
    .min(1, "Enter an email for their safety contact so the request can go out.")
    .email("That email address doesn't look right."),
  /** Optional — the number the follow-up calls use. Free text like Edit contact details (≤ 30). */
  contact_phone: z.string().trim().max(30, "Keep the phone under 30 characters.").default(""),
  dates_worked: datesWorkedSchema,
});

export type PevAddEmployerInput = z.input<typeof pevAddEmployerSchema>;
export type PevAddEmployerValues = z.output<typeof pevAddEmployerSchema>;

export const PEV_ADD_EMPLOYER_DEFAULTS: PevAddEmployerInput = {
  employer_name: "",
  contact_email: "",
  contact_phone: "",
  dates_worked: { from: "", to: "", present: false },
};
