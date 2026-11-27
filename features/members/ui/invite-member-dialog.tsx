"use client";

import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import {
  EMPLOYEE_PAY_TYPES,
  EMPLOYEE_PAY_TYPE_LABELS,
  JobTitleInput,
  payTypeHasCommission,
  payTypeHasSalary,
} from "@/entities/employee";
import { useCompanyRolesQuery } from "@/entities/role";
import { getApiErrorCode, getApiErrorMessage } from "@/shared/lib";
import { PERMISSIONS, ROLES, useCan } from "@/shared/rbac";
import {
  emptyInviteEmployment,
  inviteEmploymentToPayload,
  inviteMemberFormSchema,
  type InviteMemberFormValues,
} from "@/shared/schemas";
import { useCompanySelection } from "@/shared/tenancy";
import { DateField, FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormDescription,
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
import { EntitySelect } from "@/shared/ui/entity-select";

import { useInviteMemberMutation } from "../hooks/use-member-mutations";

const FORM_ID = "invite-member-form";

/** The Select's value for "no contract with the invitation" (an empty string is not a valid item). */
const NO_PAY = "none";

/** Refusals of `POST /core/members/invitations` that belong to one field (BAC-453). */
const FIELD_OF_CODE: Record<
  string,
  keyof Omit<InviteMemberFormValues, "employment"> | "employment.company_uuid"
> = {
  already_member: "email",
  already_invited: "email",
  unknown_role: "role_uuid",
  role_forbidden: "role_uuid",
  company_forbidden: "company_uuids",
  // The contract's company is not one of the invited ones.
  employment_company: "employment.company_uuid",
};

/** Puts a coded refusal on its field; `false` when the error belongs in a toast. */
export function applyInviteError(
  form: Pick<UseFormReturn<InviteMemberFormValues>, "setError">,
  error: unknown,
): boolean {
  const code = getApiErrorCode(error);
  const field = code ? FIELD_OF_CODE[code] : undefined;
  if (!field) return false;
  form.setError(field, {
    type: "server",
    message: getApiErrorMessage(error, "Check this field."),
  });
  return true;
}

export interface InviteMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * "Invite members": email, organization role and the companies the person
 * gets when they accept (`POST /core/members/invitations`, BAC-453, gated by
 * `member:create`). The companies start as the topbar selection — none under
 * "All companies" — and are only ever written into the invitation, never
 * into `?company=`. The backend grants them at acceptance.
 */
export function InviteMemberDialog({ open, onOpenChange }: InviteMemberDialogProps) {
  const invite = useInviteMemberMutation();
  const busy = invite.isPending;
  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && busy) return;
        onOpenChange(next);
      }}
      title="Invite members"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} className="h-9 rounded-[10px]" disabled={busy}>
            {busy ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" /> Sending…
              </>
            ) : (
              "Send invitation"
            )}
          </Button>
        </>
      }
    >
      {/* Mounted per opening: a fresh form seeded from the current selection. */}
      {open ? <InviteMemberForm invite={invite} onDone={() => onOpenChange(false)} /> : null}
    </FormModal>
  );
}

function InviteMemberForm({
  invite,
  onDone,
}: {
  invite: ReturnType<typeof useInviteMemberMutation>;
  onDone: () => void;
}) {
  const roles = useCompanyRolesQuery();
  const selection = useCompanySelection();

  const form = useForm<InviteMemberFormValues>({
    resolver: zodResolver(inviteMemberFormSchema),
    defaultValues: {
      email: "",
      role_uuid: "",
      company_uuids: selection.kind === "companies" ? [...selection.ids] : [],
      employment: emptyInviteEmployment(),
    },
  });

  // The employment block: the profile half needs `employee:update`, the pay
  // half `employee_contracts:create`; with neither there is nothing to offer.
  // A driver is not an employee (their pay is a driver contract).
  const canSetProfile = useCan(PERMISSIONS.EMPLOYEE_UPDATE);
  // The positions already in use are read with `employee:read`.
  const canReadEmployees = useCan(PERMISSIONS.EMPLOYEE_READ);
  const canSetPay = useCan(PERMISSIONS.EMPLOYEE_CONTRACTS_CREATE);
  const roleUuid = form.watch("role_uuid");
  const isDriverRole = roles.all.find((role) => role.uuid === roleUuid)?.slug === ROLES.DRIVER;
  const offerEmployment = (canSetProfile || canSetPay) && !isDriverRole;
  const employmentOn = offerEmployment && form.watch("employment.enabled") === true;
  const payType = form.watch("employment.pay_type") ?? "";
  const invitedCompanies = form.watch("company_uuids").length;

  const onSubmit = ({ employment: _block, ...values }: InviteMemberFormValues) => {
    const employment = offerEmployment
      ? inviteEmploymentToPayload(
          { company_uuids: values.company_uuids, employment: _block },
          { profile: canSetProfile, pay: canSetPay },
        )
      : undefined;
    invite.mutate(employment ? { ...values, employment } : values, {
      onSuccess: (invitation) => {
        showSuccessToast(`Invitation sent to ${invitation.email}.`);
        onDone();
      },
      onError: (error) => {
        if (applyInviteError(form, error)) return;
        showApiErrorToast(error, "The invitation could not be sent.");
      },
    });
  };

  return (
    <Form {...form}>
      <form
        id={FORM_ID}
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        aria-busy={invite.isPending}
        noValidate
      >
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="email"
                  autoComplete="off"
                  placeholder="name@company.com"
                  disabled={invite.isPending}
                  autoFocus
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="role_uuid"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Role</FormLabel>
              <Select
                value={field.value || undefined}
                onValueChange={field.onChange}
                disabled={invite.isPending || roles.isLoading}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue
                      placeholder={roles.isLoading ? "Loading roles…" : "Choose a role"}
                    />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {roles.all.map((role) => (
                    <SelectItem key={role.uuid} value={role.uuid}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>The role applies across the whole organization.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="company_uuids"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Companies</FormLabel>
              <FormControl>
                <EntitySelect
                  entityType="company"
                  multiple
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="No company access"
                  disabled={invite.isPending}
                />
              </FormControl>
              <FormDescription>
                Granted when the invitation is accepted. Without a company the person joins the
                organization with no company access until an admin grants it.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {offerEmployment ? (
          <FormField
            control={form.control}
            name="employment.enabled"
            render={({ field }) => (
              <FormItem className="flex items-start justify-between gap-4 rounded-xl border border-line px-3 py-2.5">
                <div className="flex flex-col gap-0.5">
                  <FormLabel>Add employment details</FormLabel>
                  <FormDescription>
                    {canSetPay
                      ? "Position, hire date and how they are paid — filled in when they accept, with the contract started at once."
                      : "Position and hire date — filled in when they accept."}
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value === true}
                    onCheckedChange={field.onChange}
                    disabled={invite.isPending}
                  />
                </FormControl>
              </FormItem>
            )}
          />
        ) : null}

        {employmentOn ? (
          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
            {canSetProfile ? (
              <>
                <FormField
                  control={form.control}
                  name="employment.job_title"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Position</FormLabel>
                      <FormControl>
                        <JobTitleInput
                          {...field}
                          value={field.value ?? ""}
                          suggest={canReadEmployees}
                          placeholder="Accountant"
                          disabled={invite.isPending}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="employment.hire_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Hire date</FormLabel>
                      <FormControl>
                        <DateField
                          value={field.value ?? ""}
                          onChange={field.onChange}
                          disabled={invite.isPending}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="employment.employment_type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Employment</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={invite.isPending}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="employee">Employee</SelectItem>
                          <SelectItem value="contractor">Contractor</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            ) : null}

            {canSetPay ? (
              <>
                <FormField
                  control={form.control}
                  name="employment.pay_type"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Pay</FormLabel>
                      <Select
                        value={field.value === "" ? NO_PAY : field.value}
                        onValueChange={(value) => field.onChange(value === NO_PAY ? "" : value)}
                        disabled={invite.isPending}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={NO_PAY}>No contract yet</SelectItem>
                          {EMPLOYEE_PAY_TYPES.map((value) => (
                            <SelectItem key={value} value={value}>
                              {EMPLOYEE_PAY_TYPE_LABELS[value]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        {payType === ""
                          ? "A contract can be added later on HR → Contracts."
                          : "An employee contract is created and started when they accept. If that fails they still get in — add the contract on HR → Contracts."}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {payTypeHasSalary(payType) ? (
                  <FormField
                    control={form.control}
                    name="employment.fixed_amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Monthly amount, $</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            inputMode="decimal"
                            placeholder="3000"
                            disabled={invite.isPending}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}

                {payTypeHasCommission(payType) ? (
                  <FormField
                    control={form.control}
                    name="employment.commission_percent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Commission, %</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            inputMode="decimal"
                            placeholder="2"
                            disabled={invite.isPending}
                          />
                        </FormControl>
                        {/* An invitation takes a percent only; the other bases (the
                            team's loads, hired drivers, a typed amount) are set on a
                            contract. */}
                        <FormDescription>
                          Of the rates of the loads they dispatch. For another basis, add the
                          contract on the Contracts page instead.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}

                {payType !== "" ? (
                  <FormField
                    control={form.control}
                    name="employment.start_date"
                    render={({ field }) => (
                      <FormItem className="sm:col-start-1">
                        <FormLabel>Contract start</FormLabel>
                        <FormControl>
                          <DateField
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            placeholder="Hire date"
                            disabled={invite.isPending}
                          />
                        </FormControl>
                        <FormDescription>
                          Empty = the hire date, else the day they accept.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}

                {/* One invited company is the contract's company by itself; with
                    none or several the field says which (or that one is needed). */}
                {payType !== "" && invitedCompanies !== 1 ? (
                  <FormField
                    control={form.control}
                    name="employment.company_uuid"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Paid by</FormLabel>
                        <FormControl>
                          <EntitySelect
                            entityType="company"
                            value={field.value || null}
                            onChange={(uuid) => field.onChange(uuid ?? "")}
                            placeholder="Choose a company"
                            disabled={invite.isPending || invitedCompanies === 0}
                          />
                        </FormControl>
                        <FormDescription>One of the companies they are invited to.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}
      </form>
    </Form>
  );
}
