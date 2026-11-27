"use client";

import { useEffect, useMemo } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useSelectedCompanies } from "@/entities/user";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useCompanySelection } from "@/shared/tenancy";
import {
  EditEntityField,
  EditSwitchField,
  EditTextField,
  EditTextareaField,
  EntitySelect,
  FloatingLabel,
  FormModal,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldMultiClassName,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useTeamDetailQuery } from "../hooks/use-team-detail-query";
import {
  useCreateTeamMutation,
  useSyncTeamMembersMutation,
  useUpdateTeamMutation,
} from "../hooks/use-team-mutations";
import {
  defaultTeamCompanyUuids,
  diffTeamMembers,
  teamCreateFormSchema,
  teamEditFormSchema,
  teamFormValuesToCreate,
  teamFormValuesToUpdate,
  teamRosterWithLead,
  teamToFormValues,
  type TeamFormValues,
} from "../model/team-form-schema";
import { TeamCompaniesField } from "./team-companies-field";

const FORM_ID = "team-form";

export interface TeamFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Uuid of the team to edit; `null` creates a new one. */
  teamUuid: string | null;
  /**
   * The department the team lives in. A team is created from its department's
   * page, is born into that department and never leaves it (the API rejects
   * `department_uuid` on PATCH) — so the field is shown, never chosen.
   */
  department: { uuid: string; name: string };
}

/**
 * Create / edit team modal (Figma 4323:86026): Name, the frozen Department,
 * Companies, Members, Active, Notes. Edit loads the detail first — the list
 * row has no `members` — then saves scalars (+ companies) with one PATCH and
 * applies the roster diff through the add / remove member endpoints. A new
 * team covers the companies of the URL selection by default
 * (`defaultTeamCompanyUuids`); the backend's sentences on a refused company
 * or member ("No access to company: …", "user_uuids have no access to any of
 * the team's companies: …") are shown verbatim.
 */
export function TeamFormDialog({ open, onOpenChange, teamUuid, department }: TeamFormDialogProps) {
  const isEdit = teamUuid !== null;
  // Teams reuse the department permission family — there is no `team:*`.
  const canSubmit = useCan(isEdit ? PERMISSIONS.DEPARTMENT_UPDATE : PERMISSIONS.DEPARTMENT_CREATE);

  const { data: team, isLoading: isTeamLoading } = useTeamDetailQuery(open ? teamUuid : null);
  const createMutation = useCreateTeamMutation();
  const updateMutation = useUpdateTeamMutation();
  const membersMutation = useSyncTeamMembersMutation();
  const isSubmitting =
    createMutation.isPending || updateMutation.isPending || membersMutation.isPending;

  // Companies are required on create; on edit only when the viewer could see
  // some (clearing them all is a mistake to flag, not a save) — a viewer who
  // sees none of the team's companies submits an empty list as "unchanged".
  // RHF re-reads the resolver every render, so it may follow the loaded team.
  const form = useForm<TeamFormValues>({
    resolver: zodResolver(
      isEdit ? teamEditFormSchema((team?.companies?.length ?? 0) > 0) : teamCreateFormSchema,
    ) as unknown as Resolver<TeamFormValues>,
    defaultValues: teamToFormValues(null),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // The URL selection's rows: the new team's default companies.
  const selection = useCompanySelection();
  const selectedCompanies = useSelectedCompanies();
  const defaultCompanyUuids = useMemo(
    () => defaultTeamCompanyUuids(selectedCompanies, selection.kind),
    [selectedCompanies, selection.kind],
  );

  // Prefill once the detail lands (edit) or clear (create) on every open; a new
  // team starts with its department set and the selection's companies.
  useEffect(() => {
    if (!open) return;
    form.reset({
      ...teamToFormValues(isEdit ? (team ?? null) : null),
      ...(!isEdit ? { department_uuid: department.uuid, company_uuids: defaultCompanyUuids } : {}),
    });
  }, [open, isEdit, team, department.uuid, defaultCompanyUuids, form]);

  const handleOpenChange = (value: boolean) => {
    if (!value) form.reset(teamToFormValues(null));
    onOpenChange(value);
  };

  const handleSubmit = async (values: TeamFormValues) => {
    try {
      if (team) {
        await updateMutation.mutateAsync({
          uuid: team.uuid,
          data: teamFormValuesToUpdate(values, teamToFormValues(team)),
        });
        // The lead on both sides: the PATCH already put them on the team, so the
        // diff neither adds nor removes them.
        const diff = diffTeamMembers(
          teamRosterWithLead({
            user_uuids: (team.members ?? []).map((member) => member.uuid),
            lead_user_uuid: values.lead_user_uuid,
          }),
          teamRosterWithLead(values),
        );
        if (diff.add.length > 0 || diff.remove.length > 0) {
          await membersMutation.mutateAsync({ uuid: team.uuid, ...diff });
        }
        showSuccessToast("Team updated.");
      } else {
        await createMutation.mutateAsync(teamFormValuesToCreate(values));
        showSuccessToast("Team created.");
      }
      handleOpenChange(false);
    } catch (error: unknown) {
      // The backend names the refused company / members in its sentence — show it as is.
      showApiErrorToast(
        error,
        isEdit ? "The team could not be updated." : "The team could not be created.",
      );
    }
  };

  const waitingForDetail = isEdit && isTeamLoading;
  const companyUuids = form.watch("company_uuids");

  return (
    <FormModal
      open={open}
      onOpenChange={handleOpenChange}
      title={isEdit ? "Edit team" : "Add team"}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 w-20 cursor-pointer rounded-xl border-line"
            disabled={isSubmitting}
            onClick={() => handleOpenChange(false)}
          >
            Cancel
          </Button>
          {canSubmit ? (
            <Button
              type="submit"
              form={FORM_ID}
              className="h-9 w-20 cursor-pointer rounded-xl"
              disabled={isSubmitting || waitingForDetail}
            >
              {isSubmitting ? "Saving…" : isEdit ? "Save" : "Create"}
            </Button>
          ) : null}
        </>
      }
    >
      {waitingForDetail ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-[50px] w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <Form {...form}>
          <form
            id={FORM_ID}
            onSubmit={form.handleSubmit(handleSubmit)}
            className="flex flex-col gap-2"
          >
            <EditTextField control={form.control} name="name" label="Name" required />

            {/* Shown, never chosen — see the `department` prop. */}
            <div className="relative">
              <FloatingLabel floated standalone>
                Department
              </FloatingLabel>
              <Input
                value={team?.department.name ?? department.name}
                readOnly
                disabled
                aria-label="Department"
                className={cn(floatingFieldInputClassName, "disabled:opacity-100")}
              />
            </div>

            <TeamCompaniesField knownCompanies={team?.companies} disabled={isSubmitting} />

            <FormField
              control={form.control}
              name="user_uuids"
              render={({ field }) => {
                const hasValue = (field.value ?? []).length > 0;
                return (
                  <FormItem className="group relative min-w-0 grid-cols-1">
                    <FloatingLabel floated={hasValue}>Members</FloatingLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="user"
                        multiple
                        value={field.value ?? []}
                        onChange={field.onChange}
                        placeholder=""
                        className={cn(
                          floatingFieldMultiClassName,
                          hasValue
                            ? floatingFieldFloatedPadding
                            : "group-focus-within:pt-[22px] group-focus-within:pb-2",
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                );
              }}
            />

            {/* People with access to one of the team's companies — the backend's rule for a lead. */}
            <EditEntityField
              control={form.control}
              name="lead_user_uuid"
              label="Team lead"
              entityType="user"
              params={{ companyUuids }}
              selectedLabel={team?.lead?.full_name}
            />

            <EditSwitchField control={form.control} name="is_active" label="Active" />
            <EditTextareaField control={form.control} name="description" label="Notes" />
          </form>
        </Form>
      )}
    </FormModal>
  );
}
