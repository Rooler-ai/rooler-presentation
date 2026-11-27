"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { EditTextField, showApiErrorToast, showSuccessToast, showWarningToast } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { IconPlus } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { useAddPevEmployerMutation } from "../../../../hooks/use-candidate-pev-actions";
import {
  PEV_ADD_EMPLOYER_DEFAULTS,
  pevAddEmployerSchema,
  type PevAddEmployerInput,
  type PevAddEmployerValues,
} from "../../../../lib/pev-add-employer.schema";
import { PevDatesWorkedField } from "./pev-dates-worked-field";

/**
 * "Add an employer the application missed" (Figma 5588:83281): a 12px-radius
 * box on the card surface — three float-label fields in a row (Employer name,
 * Safety contact email, Dates worked — a month range, `PevDatesWorkedField`;
 * one column on a narrow column) and
 * "+ Add and send request" (primary text on an outline button). Shown only to
 * who can write.
 *
 * The backend adds the employer and sends the driver a release naming it
 * (49 CFR 40.321(b)); the request is emailed by itself once that's signed.
 * When the release couldn't go (`send_problem`: no phone or email for the
 * driver…) the employer is still added — the toast says what's wrong. The
 * fields clear for the next one either way.
 */
export function PevAddEmployer({
  candidateUuid,
  firstName,
}: {
  candidateUuid: string;
  firstName: string | null | undefined;
}) {
  const add = useAddPevEmployerMutation(candidateUuid);
  const form = useForm<PevAddEmployerInput, unknown, PevAddEmployerValues>({
    resolver: zodResolver(pevAddEmployerSchema),
    defaultValues: PEV_ADD_EMPLOYER_DEFAULTS,
  });
  const name = firstName?.trim() || "The driver";

  const submit = form.handleSubmit(async (values) => {
    try {
      const request = await add.mutateAsync(values);
      form.reset(PEV_ADD_EMPLOYER_DEFAULTS);
      if (request.send_problem)
        showWarningToast(`${request.employer_name} added, not sent: ${request.send_problem}`);
      else if (request.status === "not_needed")
        showSuccessToast(`${request.employer_name} added — no request is needed`);
      else
        showSuccessToast(
          `${name} was sent a release naming ${request.employer_name}. The request goes out once it's signed.`,
        );
    } catch (error) {
      showApiErrorToast(error, "Could not add the employer");
    }
  });

  return (
    <Form {...form}>
      <form
        onSubmit={(event) => void submit(event)}
        aria-label="Add an employer"
        className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface-card p-3"
      >
        <div className="grid grid-cols-1 gap-1.5 @2xl:grid-cols-2 @5xl:grid-cols-4">
          <EditTextField
            control={form.control}
            name="employer_name"
            label="Employer name"
            placeholder="Name"
          />
          <EditTextField
            control={form.control}
            name="contact_email"
            label="Safety contact email"
            placeholder="safety@company.com"
          />
          <EditTextField
            control={form.control}
            name="contact_phone"
            label="Phone (optional)"
            placeholder="(555) 010-0142"
          />
          <PevDatesWorkedField
            control={form.control}
            name="dates_worked"
            label="Dates worked"
            placeholder="Jan 2024 – Mar 2024"
          />
        </div>
        <button
          type="submit"
          aria-disabled={add.isPending || undefined}
          aria-busy={add.isPending || undefined}
          onClick={add.isPending ? (event) => event.preventDefault() : undefined}
          className={cn(
            "flex h-9 items-center gap-1.5 self-start rounded-xl border border-line bg-surface px-3 text-sm/5 font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary",
            add.isPending
              ? "cursor-default opacity-50"
              : "cursor-pointer hover:bg-surface-secondary",
          )}
        >
          <IconPlus className="size-4" aria-hidden="true" />
          {add.isPending ? "Sending…" : "Add and send request"}
        </button>
      </form>
    </Form>
  );
}
