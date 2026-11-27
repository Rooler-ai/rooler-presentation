"use client";

import { useState } from "react";

import type { ImportEmailRuleRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, usePermissions, useCan } from "@/shared/rbac";
import { useSingleCompanyId } from "@/shared/tenancy";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/components/alert-dialog";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Switch } from "@/shared/ui/components/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconEdit02, IconInfoCircle, IconPlus, IconTrash01 } from "@/shared/ui/icons";
import { SettingsSection } from "@/shared/ui/settings-page";

import { KIND_LABELS } from "../../lib/kind-labels";
import {
  useDeleteEmailRuleMutation,
  useEmailRulesQuery,
  useUpdateEmailRuleMutation,
} from "../../hooks/use-email-rules";
import { EmailRuleFormDialog } from "./email-rule-form-dialog";

const NEVER_FIRED_HINT =
  "Never fired — either the criteria are too narrow, or nobody connected the mailbox these emails arrive in (mail access is per user).";

/** The bordered 32px icon button of the settings cards. */
const iconButtonClass =
  "size-8 shrink-0 rounded-lg border border-line bg-surface p-0 text-label hover:text-primary [&_svg]:size-4";

/** One "From: efs.com" chip of the Criteria cell. */
function CriterionChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex max-w-56 items-center gap-1 rounded-md bg-surface-secondary px-1.5 py-0.5 text-xs">
      <span className="shrink-0 text-label-tertiary">{label}:</span>
      <span className="truncate text-label-secondary">{value}</span>
    </span>
  );
}

function CriteriaCell({ rule }: { rule: ImportEmailRuleRead }) {
  const criteria = [
    ["From", rule.from_contains],
    ["Subject", rule.subject_contains],
    ["File", rule.filename_contains],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  if (criteria.length === 0) return <span className="text-label-tertiary">—</span>;

  return (
    // Multiple filled criteria AND together — they all must match one email.
    <div className="flex flex-wrap items-center gap-1">
      {criteria.map(([label, value], index) => (
        <span key={label} className="inline-flex items-center gap-1">
          {index > 0 ? (
            <span className="text-[10px] font-medium text-label-tertiary">AND</span>
          ) : null}
          <CriterionChip label={label} value={value} />
        </span>
      ))}
    </div>
  );
}

function MatchesCell({ rule }: { rule: ImportEmailRuleRead }) {
  const neverFired = !rule.match_count && !rule.last_matched_at;

  if (neverFired) {
    return (
      <span className="inline-flex items-center gap-1.5 text-label-tertiary">
        0
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex cursor-default">
              <IconInfoCircle className="h-3.5 w-3.5" />
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-72">{NEVER_FIRED_HINT}</TooltipContent>
        </Tooltip>
      </span>
    );
  }

  return (
    <div className="flex flex-col">
      <span className="text-label">{rule.match_count ?? 0}</span>
      <span className="text-xs text-label-tertiary">
        Last: {formatDateTime(rule.last_matched_at)}
      </span>
    </div>
  );
}

/**
 * Email watchdog rules — watch the connected mailbox for fuel/toll statements
 * and stage matching attachments as import runs. A settings section (Account
 * settings › Email rules) holding the rules table; owns its list, the
 * create/edit dialog and the delete confirm.
 */
export function EmailRulesSection() {
  const canCreate = useCan(PERMISSIONS.IMPORT_RULE_CREATE);
  const canUpdate = useCan(PERMISSIONS.IMPORT_RULE_UPDATE);
  const canDelete = useCan(PERMISSIONS.IMPORT_RULE_DELETE);

  // A deep link to ?tab=email-rules mounts this before auth/me resolves — hold
  // the fetch until permissions are known, so we never fire an unauthorized GET.
  const permissions = usePermissions();
  const rulesQuery = useEmailRulesQuery({
    enabled: permissions?.includes(PERMISSIONS.IMPORT_RULE_READ) ?? false,
  });
  const updateMutation = useUpdateEmailRuleMutation();
  const deleteMutation = useDeleteEmailRuleMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<ImportEmailRuleRead | null>(null);
  const [deletingRule, setDeletingRule] = useState<ImportEmailRuleRead | null>(null);

  const rules = rulesQuery.data?.items ?? [];
  // The list spans the selected companies; under one, every row would repeat its name.
  const showCompany = useSingleCompanyId() === null;

  const openCreate = () => {
    setEditingRule(null);
    setFormOpen(true);
  };

  const openEdit = (rule: ImportEmailRuleRead) => {
    setEditingRule(rule);
    setFormOpen(true);
  };

  const toggleActive = (rule: ImportEmailRuleRead, checked: boolean) => {
    updateMutation.mutate({ uuid: rule.uuid, data: { is_active: checked } });
  };

  const confirmDelete = () => {
    if (!deletingRule) return;
    deleteMutation.mutate(deletingRule.uuid, { onSettled: () => setDeletingRule(null) });
  };

  return (
    <>
      <SettingsSection
        id="email-rules-list"
        title="Rules"
        description="Matched statements are fetched and staged as an import run for your review — never committed automatically. Only .csv, .xlsx and .xls attachments are picked up."
        action={
          canCreate ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 gap-1.5 rounded-xl border-line bg-surface px-4 text-primary [&_svg]:size-4"
              onClick={openCreate}
            >
              <IconPlus aria-hidden />
              New rule
            </Button>
          ) : null
        }
      >
        {rulesQuery.isLoading ? (
          <div className="flex flex-col gap-2 p-3" aria-busy>
            <Skeleton className="h-9 rounded-xl" />
            <Skeleton className="h-9 rounded-xl" />
            <Skeleton className="h-9 rounded-xl" />
          </div>
        ) : rulesQuery.isError ? (
          <div className="p-3">
            <CompactErrorFallback
              message="Couldn't load the email rules."
              onRetry={() => void rulesQuery.refetch()}
            />
          </div>
        ) : rules.length === 0 ? (
          <div className="flex flex-col gap-0.5 px-3 py-2.5">
            <p className="text-sm leading-5 font-medium text-label">No email rules yet</p>
            <p className="text-xs leading-[18px] text-label-secondary">
              Create a rule to have fuel and toll statements picked up from email automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-3">Name</TableHead>
                  {showCompany ? <TableHead>Company</TableHead> : null}
                  <TableHead>Kind</TableHead>
                  <TableHead>Criteria</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead>Matches</TableHead>
                  <TableHead className="w-24 pr-3 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((rule) => (
                  <TableRow key={rule.uuid}>
                    <TableCell className="pl-3 font-medium text-label">{rule.name}</TableCell>
                    {showCompany ? (
                      <TableCell className="whitespace-nowrap text-label-secondary">
                        {rule.company.name}
                      </TableCell>
                    ) : null}
                    <TableCell className="whitespace-nowrap text-label-secondary">
                      <span className="capitalize">{KIND_LABELS[rule.kind]}</span>
                      {rule.provider ? (
                        <span className="text-label-tertiary"> · {rule.provider}</span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <CriteriaCell rule={rule} />
                    </TableCell>
                    <TableCell>
                      {canUpdate ? (
                        <Switch
                          checked={rule.is_active}
                          onCheckedChange={(checked) => toggleActive(rule, checked)}
                          disabled={updateMutation.isPending}
                          aria-label={`Toggle ${rule.name}`}
                        />
                      ) : (
                        <span className="inline-flex h-6 items-center rounded-[14px] bg-surface-secondary px-2 text-xs leading-[18px] font-medium text-label-secondary">
                          {rule.is_active ? "Active" : "Inactive"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <MatchesCell rule={rule} />
                    </TableCell>
                    <TableCell className="pr-3">
                      <div className="flex items-center justify-end gap-2">
                        {canUpdate ? (
                          <Button
                            type="button"
                            variant="ghost"
                            className={iconButtonClass}
                            aria-label={`Edit ${rule.name}`}
                            onClick={() => openEdit(rule)}
                          >
                            <IconEdit02 aria-hidden />
                          </Button>
                        ) : null}
                        {canDelete ? (
                          <Button
                            type="button"
                            variant="ghost"
                            className={`${iconButtonClass} hover:text-accent-red`}
                            aria-label={`Delete ${rule.name}`}
                            onClick={() => setDeletingRule(rule)}
                          >
                            <IconTrash01 aria-hidden />
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SettingsSection>

      <EmailRuleFormDialog open={formOpen} onOpenChange={setFormOpen} rule={editingRule} />

      <AlertDialog
        open={Boolean(deletingRule)}
        onOpenChange={(open) => {
          if (!open) setDeletingRule(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete rule?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deletingRule?.name}” will stop watching for matching emails. Already staged import
              runs are kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
