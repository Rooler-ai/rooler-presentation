"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { z } from "zod";

import { memberEntityKeys, useMemberCompaniesQuery } from "@/entities/member";
import { useMe } from "@/entities/user";
import { getCompanySelectionError, isNotFoundError } from "@/shared/lib";
import {
  CompanyBadge,
  ConfirmDialog,
  FormModal,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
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
import { EntitySelect } from "@/shared/ui/entity-select";
import { IconLock01 } from "@/shared/ui/icons";

import { useSetMemberCompaniesMutation } from "../hooks/use-member-mutations";
import {
  joinCompanyNames,
  removedCompanies,
  splitMemberCompanies,
  type AccessCompany,
} from "../lib/company-access";
import type { MemberRead } from "../model/types";

const FORM_ID = "member-company-access-form";

/** `[]` is valid: a member may keep the membership with no company at all. */
const companyAccessSchema = z.object({ company_uuids: z.array(z.string()) });
type CompanyAccessValues = z.infer<typeof companyAccessSchema>;

export interface CompanyAccessDialogProps {
  /** The member being edited; `null` closes the dialog. Never the signed-in user (403). */
  member: MemberRead | null;
  onClose: () => void;
}

/**
 * "Company access — <name>": which of the editor's companies the member can
 * reach (`GET` / `PUT /core/members/{uuid}/companies`, `company_access:update`).
 * The PUT replaces the grants among the editor's OWN companies; grants outside
 * them are shown locked and the server keeps them — the footnote says so, or a
 * partial-access admin would read a partial list as the whole truth.
 */
export function CompanyAccessDialog({ member, onClose }: CompanyAccessDialogProps) {
  const name = member ? member.full_name?.trim() || member.email : "";
  // Here, not in the form, so the footer's Save knows a save is in flight.
  const setCompanies = useSetMemberCompaniesMutation();
  // Not closable mid-save: the save's callbacks run on this (still mounted)
  // mutation, so a dialog closed and reopened for another member would be
  // closed by the first save's `onDone`.
  const busy = setCompanies.isPending;
  return (
    <FormModal
      open={member !== null}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
      title={`Company access — ${name}`}
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} className="h-9 rounded-[10px]" disabled={busy}>
            {busy ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" /> Saving…
              </>
            ) : (
              "Save"
            )}
          </Button>
        </>
      }
    >
      {/* Keyed by the member: a fresh form per person, seeded from their grants. */}
      {member ? (
        <CompanyAccessForm
          key={member.uuid}
          member={member}
          setCompanies={setCompanies}
          onDone={onClose}
        />
      ) : null}
    </FormModal>
  );
}

function CompanyAccessForm({
  member,
  setCompanies,
  onDone,
}: {
  member: MemberRead;
  setCompanies: ReturnType<typeof useSetMemberCompaniesMutation>;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const { companies: editorCompanies } = useMe();
  const grants = useMemberCompaniesQuery(member.uuid);

  const granted = useMemo<AccessCompany[]>(
    () => grants.data?.companies ?? [],
    [grants.data?.companies],
  );
  const { editable, fixed } = useMemo(
    () => splitMemberCompanies(granted, editorCompanies),
    [granted, editorCompanies],
  );
  // Every name the dialog may need: the member's grants and the editor's companies.
  const named = useMemo<AccessCompany[]>(
    () => [...granted, ...editorCompanies.map(({ uuid, name }) => ({ uuid, name }))],
    [granted, editorCompanies],
  );

  const form = useForm<CompanyAccessValues>({
    resolver: zodResolver(companyAccessSchema),
    defaultValues: { company_uuids: [] },
  });
  // Seed once the grants arrive; a refetch while editing must not wipe the picks.
  const seeded = grants.isSuccess;
  useEffect(() => {
    if (seeded && !form.formState.isDirty) form.reset({ company_uuids: editable });
  }, [seeded, editable, form]);

  // A save that takes access away waits for the confirm dialog.
  const [pendingRemoval, setPendingRemoval] = useState<{
    values: CompanyAccessValues;
    removed: AccessCompany[];
  } | null>(null);

  const save = (values: CompanyAccessValues) => {
    setCompanies.mutate(
      { userUuid: member.uuid, companyUuids: values.company_uuids },
      {
        onSuccess: () => {
          showSuccessToast("Company access updated.");
          setPendingRemoval(null);
          onDone();
        },
        onError: (error) => {
          setPendingRemoval(null);
          if (isNotFoundError(error)) {
            // Left the organization meanwhile — the list must drop the row.
            void queryClient.invalidateQueries({ queryKey: memberEntityKeys.root() });
            showErrorToast("This person is no longer a member of the organization.");
            onDone();
            return;
          }
          // A 403 naming a company is about the body, not the page's selection —
          // say which one by name, never through the selection "access lost" path.
          const refusal = getCompanySelectionError(error);
          if (refusal?.kind === "company-forbidden" && refusal.companyUuid) {
            const company = named.find(
              (row) => row.uuid.toLowerCase() === refusal.companyUuid?.toLowerCase(),
            );
            showErrorToast(`You do not have access to ${company?.name ?? "that company"}.`);
            return;
          }
          showApiErrorToast(error, "Company access could not be saved.");
        },
      },
    );
  };

  const onSubmit = (values: CompanyAccessValues) => {
    const removed = removedCompanies(editable, values.company_uuids, named);
    if (removed.length > 0) setPendingRemoval({ values, removed });
    else save(values);
  };

  if (grants.isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="size-5 animate-spin text-label-tertiary" aria-label="Loading" />
      </div>
    );
  }
  if (grants.isError) {
    return (
      <div className="flex flex-col items-start gap-2 text-sm text-label-secondary">
        Company access could not be loaded.
        <Button
          type="button"
          variant="outline"
          className="h-8 rounded-lg"
          onClick={() => void grants.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  const removingAll =
    pendingRemoval !== null && pendingRemoval.values.company_uuids.length === 0 && !fixed.length;

  return (
    <Form {...form}>
      <form
        id={FORM_ID}
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        aria-busy={setCompanies.isPending}
      >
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
                  disabled={setCompanies.isPending}
                />
              </FormControl>
              <FormDescription>
                Only your companies are listed. Access to companies you cannot see stays as it is.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {fixed.length > 0 ? (
          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-1.5 text-sm font-medium text-label-secondary">
              <IconLock01 className="size-4" aria-hidden />
              Also has access to — outside your companies
            </span>
            <span className="flex flex-wrap gap-2">
              {fixed.map((company) => (
                <span
                  key={company.uuid}
                  className="flex h-7 items-center rounded-lg border border-line px-2"
                >
                  <CompanyBadge company={company} className="text-label-secondary" />
                </span>
              ))}
            </span>
          </div>
        ) : null}
      </form>

      <ConfirmDialog
        open={pendingRemoval !== null}
        onOpenChange={(open) => {
          if (!open && !setCompanies.isPending) setPendingRemoval(null);
        }}
        title={removingAll ? "Remove all company access?" : "Remove company access?"}
        description={
          <>
            <span className="font-medium text-foreground">
              {member.full_name?.trim() || member.email}
            </span>{" "}
            loses access to {joinCompanyNames(pendingRemoval?.removed ?? [])} on their next request;
            their organization membership and role stay.
          </>
        }
        confirmLabel="Remove access"
        pendingLabel="Saving…"
        isPending={setCompanies.isPending}
        onConfirm={() => {
          if (pendingRemoval) save(pendingRemoval.values);
        }}
      />
    </Form>
  );
}
