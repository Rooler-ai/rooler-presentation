"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";

import {
  AppHrSchemasCandidateCandidateRead as CandidateRead,
  DriverStatus,
  RateType,
} from "@/shared/api/generated/models";
import type { HireGateRead, MoveToActiveRequest } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { formatDate, toIsoDate } from "@/shared/lib/format";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/components/alert";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";
import { DateTimePicker } from "@/shared/ui/datetime-picker";
import { DateField, showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import {
  CONTRACT_TYPE_LABELS,
  CONTRACT_TYPE_VALUES,
  contractTermsFormValuesToHireTerms,
  contractTermsSchema,
  deriveRateTypeFromContractType,
  emptyContractTermsValues,
  type ContractTermsFormValues,
} from "@/shared/schemas";

import {
  useCandidateHireGateQuery,
  useMoveToActiveMutation,
} from "../hooks/use-candidate-move-to-active";
import { DATE_OF_BIRTH_MIN, dateOfBirthMax } from "../lib/date-of-birth-range";
import { asksForRehireOverride, getHireGateConflict } from "../lib/hire-gate-conflict";
import { DRIVER_STATUS_OPTIONS } from "../model/driver-status-config";

const EMERALD = "bg-emerald-600 text-white hover:bg-emerald-700";

const filterDecimal = (onChange: (value: string) => void) => (e: ChangeEvent<HTMLInputElement>) =>
  onChange(e.target.value.replace(/[^\d.]/g, ""));

const filterInteger = (onChange: (value: string) => void) => (e: ChangeEvent<HTMLInputElement>) =>
  onChange(e.target.value.replace(/[^\d]/g, ""));

/**
 * Move to Active form = the canonical contract-terms schema (single source of
 * truth for rate validation) intersected with the hire date and the driver
 * fields the command takes. Email is only required when the case has none on
 * file; the date of birth falls back to the person's own when left empty.
 */
const makeMoveToActiveFormSchema = (needsEmail: boolean) =>
  contractTermsSchema.and(
    z.object({
      hire_date: z.string().min(1, "Pick the start date"),
      email: needsEmail
        ? z.string().trim().min(1, "Email is required").email("Enter a valid email")
        : z.string().trim(),
      phone: z.string().trim(),
      date_of_birth: z.string(),
      driver_status: z.string(),
      payment_allocation: z.string().trim(),
      local_driver: z.boolean(),
    }),
  );

type MoveToActiveFormValues = ContractTermsFormValues & {
  hire_date: string;
  email: string;
  phone: string;
  date_of_birth: string;
  driver_status: string;
  payment_allocation: string;
  local_driver: boolean;
};

export interface MoveToActiveDialogProps {
  candidate: CandidateRead;
  onClose: () => void;
  /**
   * The case has no hiring steps — a candidate added before the hiring
   * pipeline, until the backend's steps backfill runs. The backend's gate
   * checks only the steps a case has, so it passes such a case with nothing
   * checked; the dialog holds the hire instead.
   */
  noSteps?: boolean;
}

const NO_STEPS_REASON =
  "This case has no hiring steps yet, so nothing has been checked. Its steps have to be built before the candidate can be moved to Active.";

/**
 * Move to Active (guides 02 / 08): what still blocks the hire on top — the
 * gate read, its reasons as the backend writes them — then the start date,
 * the driver overrides and the contract terms. The command creates (or
 * reactivates) the driver with an ACTIVE contract and closes the case as
 * hired; previous employer verification may stay open for 30 days after the
 * start date. The hire button waits for a passing gate; a refusal the read
 * couldn't see (date, pay terms) comes back as reasons in the same notice.
 */
export function MoveToActiveDialog({
  candidate,
  onClose,
  noSteps = false,
}: MoveToActiveDialogProps) {
  const gateQuery = useCandidateHireGateQuery(candidate.uuid);
  const mutation = useMoveToActiveMutation();
  const [refusal, setRefusal] = useState<string[] | null>(null);
  // Only once the backend asks (409): the last separation said this person can't be re-hired.
  const [overrideAsked, setOverrideAsked] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [overrideError, setOverrideError] = useState(false);

  const needsEmail = !candidate.email;
  const schema = useMemo(() => makeMoveToActiveFormSchema(needsEmail), [needsEmail]);

  const form = useForm<MoveToActiveFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<MoveToActiveFormValues>,
    defaultValues: {
      hire_date: toIsoDate(new Date()),
      email: "",
      phone: "",
      // Prefilled so the operator sees (and can fix) what the driver gets;
      // left empty, the command uses the person's own.
      date_of_birth: candidate.date_of_birth ?? "",
      driver_status: "",
      payment_allocation: "",
      local_driver: false,
      ...emptyContractTermsValues,
    },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const contractType = form.watch("contract_type");
  // Rate type is not asked in the hire flow — it follows from the contract type
  // (Company CPM -> cpm, everything else -> percentage). Keep the form value in
  // sync so the shared contract-terms validation still applies.
  const rateType = deriveRateTypeFromContractType(contractType);
  useEffect(() => {
    form.setValue("rate_type", rateType);
  }, [form, rateType]);

  const handleSubmit = form.handleSubmit((values) => {
    if (overrideAsked && overrideReason.trim().length < 10) {
      setOverrideError(true);
      return;
    }
    setOverrideError(false);
    const phone = values.phone.trim();
    const data: MoveToActiveRequest = {
      hire_date: values.hire_date,
      contract: contractTermsFormValuesToHireTerms(values),
      email: values.email.trim() || undefined,
      driver_status: values.driver_status ? (values.driver_status as DriverStatus) : undefined,
      payment_allocation: values.payment_allocation ? Number(values.payment_allocation) : undefined,
      local_driver: values.local_driver,
      ...(overrideAsked ? { override_reason: overrideReason.trim() } : {}),
      driver: {
        ...(values.date_of_birth ? { date_of_birth: values.date_of_birth } : {}),
        ...(phone ? { phone } : {}),
      },
    };

    setRefusal(null);
    mutation.mutate(
      { uuid: candidate.uuid, data },
      {
        onSuccess: (result) => {
          const pev = result.pev_due_on
            ? ` Finish previous employer verification by ${formatDate(result.pev_due_on)}.`
            : "";
          showSuccessToast(
            `${result.driver.name ?? candidate.full_name} is now an active driver.${pev}`,
          );
          onClose();
        },
        onError: (error) => {
          // The gate's refusal lists what to fix — keep it in the dialog, not a toast.
          const reasons = getHireGateConflict(error);
          if (asksForRehireOverride(error)) {
            setOverrideAsked(true);
            showErrorToast(getErrorMessage(error));
          } else if (reasons) setRefusal(reasons);
          else showApiErrorToast(error, "Could not move the candidate to Active.");
        },
      },
    );
  });

  const gate = gateQuery.data;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Move {candidate.full_name} to Active</DialogTitle>
          <DialogDescription>
            Creates the driver with an active contract and closes the hiring case.
          </DialogDescription>
        </DialogHeader>

        <HireGateNotice
          gate={gate}
          isLoading={gateQuery.isLoading}
          isError={gateQuery.isError}
          refusal={refusal ?? (noSteps ? [NO_STEPS_REASON] : null)}
        />

        <Form {...form}>
          <form onSubmit={handleSubmit} noValidate className="space-y-8">
            {/* ---------------------------------------------- Start date */}
            <section className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Start
              </h3>
              <FormField
                control={form.control}
                name="hire_date"
                render={({ field }) => (
                  <FormItem className="md:w-1/2 md:pr-2">
                    <FormLabel>
                      Hire date <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <DateField value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">
                      The contract starts on this date unless a start date is set below.
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </section>

            {/* ---------------------------------------------- Driver info */}
            <section className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Driver
              </h3>

              {needsEmail ? (
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor={field.name}>
                        Email <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          id={field.name}
                          type="email"
                          autoComplete="off"
                          placeholder="driver@example.com"
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground">
                        Required — the new driver has no email on file yet.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}

              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="driver_status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor={field.name}>Driver status</FormLabel>
                      <FormControl>
                        <Select value={field.value || undefined} onValueChange={field.onChange}>
                          <SelectTrigger id={field.name}>
                            <SelectValue placeholder="Default" />
                          </SelectTrigger>
                          <SelectContent>
                            {DRIVER_STATUS_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="date_of_birth"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date of birth</FormLabel>
                      <FormControl>
                        <DateField
                          value={field.value}
                          onChange={field.onChange}
                          min={DATE_OF_BIRTH_MIN}
                          max={dateOfBirthMax()}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor={field.name}>Phone</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          id={field.name}
                          autoComplete="off"
                          placeholder="Override candidate phone"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="payment_allocation"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor={field.name}>Payment allocation (%)</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          id={field.name}
                          inputMode="numeric"
                          autoComplete="off"
                          placeholder="Optional"
                          onChange={filterInteger(field.onChange)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="local_driver"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                      <div>
                        <FormLabel htmlFor={field.name} className="cursor-pointer">
                          Local driver
                        </FormLabel>
                        <p className="text-xs text-muted-foreground">
                          Runs local / regional routes.
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          id={field.name}
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </section>

            {/* ---------------------------------------------- Contract terms */}
            <section className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Contract terms
              </h3>

              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="contract_type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor={field.name}>Contract type</FormLabel>
                      <FormControl>
                        <Select value={field.value || undefined} onValueChange={field.onChange}>
                          <SelectTrigger id={field.name}>
                            <SelectValue placeholder="Select a contract type" />
                          </SelectTrigger>
                          <SelectContent>
                            {CONTRACT_TYPE_VALUES.map((type) => (
                              <SelectItem key={type} value={type}>
                                {CONTRACT_TYPE_LABELS[type]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contract_number"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor={field.name}>Contract number</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          id={field.name}
                          autoComplete="off"
                          placeholder="e.g. DC-1024"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="hold_weeks"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor={field.name}>Hold weeks</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          id={field.name}
                          inputMode="numeric"
                          autoComplete="off"
                          placeholder="e.g. 1"
                          onChange={filterInteger(field.onChange)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {rateType === RateType.cpm ? (
                  <>
                    <FormField
                      control={form.control}
                      name="loaded_cpm"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel htmlFor={field.name}>Loaded CPM</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              id={field.name}
                              inputMode="decimal"
                              autoComplete="off"
                              placeholder="e.g. 0.55"
                              onChange={filterDecimal(field.onChange)}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="empty_cpm"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel htmlFor={field.name}>Empty CPM</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              id={field.name}
                              inputMode="decimal"
                              autoComplete="off"
                              placeholder="e.g. 0.40"
                              onChange={filterDecimal(field.onChange)}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                ) : null}

                {rateType === RateType.percentage ? (
                  <FormField
                    control={form.control}
                    name="rate_value"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel htmlFor={field.name}>Percentage</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            id={field.name}
                            inputMode="decimal"
                            autoComplete="off"
                            placeholder="e.g. 85"
                            onChange={filterDecimal(field.onChange)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}

                <div className="grid gap-4 md:col-span-2 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="contract_start_date"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contract start date</FormLabel>
                        <FormControl>
                          <DateTimePicker
                            date={field.value}
                            onDateChange={field.onChange}
                            placeholder="Select start date"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="contract_end_date"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contract end date</FormLabel>
                        <FormControl>
                          <DateTimePicker
                            date={field.value}
                            onDateChange={field.onChange}
                            placeholder="Select end date"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </section>

            {overrideAsked ? (
              <div className="grid gap-2">
                <label htmlFor="rehire-override-reason" className="text-sm font-medium">
                  Why re-hire anyway? <span className="text-destructive">*</span>
                </label>
                <Textarea
                  id="rehire-override-reason"
                  rows={2}
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                />
                {overrideError ? (
                  <p className="text-sm text-destructive">Use at least 10 characters.</p>
                ) : null}
              </div>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                className={EMERALD}
                disabled={mutation.isPending || noSteps || gate?.passed === false}
              >
                {mutation.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
                Move to Active
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The gate above the form: what blocks the hire (the read's reasons, or the
 * command's when it refused), what is on file and what carries on after hire.
 * A failed read only says so — the command still checks the gate itself.
 */
function HireGateNotice({
  gate,
  isLoading,
  isError,
  refusal,
}: {
  gate: HireGateRead | undefined;
  isLoading: boolean;
  isError: boolean;
  refusal: string[] | null;
}) {
  if (isLoading) return <Skeleton className="h-16 w-full rounded-lg" />;

  const blockers = refusal ?? (gate && !gate.passed ? gate.reasons : []);
  const afterHire = gate?.post_hire_open ?? [];
  const overrides = gate?.overrides_on_file ?? 0;

  return (
    <div className="space-y-3">
      {blockers.length > 0 ? (
        <Alert variant="destructive">
          <AlertTitle>Can&apos;t move to Active yet</AlertTitle>
          <AlertDescription>
            <ul className="list-disc space-y-0.5 pl-4">
              {blockers.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}
      {isError ? (
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t check what blocks the hire. Moving to Active checks it again.
        </p>
      ) : null}
      {afterHire.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          Continues after hire: {afterHire.join(", ")} — due 30 days after the start date.
        </p>
      ) : null}
      {overrides > 0 ? (
        <p className="text-sm text-muted-foreground">
          {overrides} override{overrides === 1 ? "" : "s"} on file.
        </p>
      ) : null}
    </div>
  );
}
