"use client";

import { useMemo, useState } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink, useScopedRouter, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { IconPlus, IconShieldTick, IconUpload01 } from "@/shared/ui/icons";
import { QueryFilterError } from "@/shared/ui/query-filters";

import { useInsurancePoliciesQuery } from "../hooks/use-policies";
import {
  NEW_POLICY_HREF,
  POLICY_STATUS_OPTIONS,
  policyHref,
  UPLOAD_CERTIFICATE_HREF,
} from "../lib/policies";
import { getPoliciesColumns } from "./policies/policies-columns";

const ALL = "all";

/**
 * Fleet › Insurance › Policies (handoff 17 §1): the selection's policies,
 * newest term first, filtered by status and by the day they were in force. A
 * row opens the policy's page. Adding one is by hand or from a certificate.
 */
export function InsurancePoliciesPanel() {
  const canManage = useCan(PERMISSIONS.FLEET_INSURANCE_MANAGE);
  const router = useScopedRouter();
  const showCompany = useShowCompanyColumn();

  const [status, setStatus] = useState<string>(ALL);
  const [inForceOn, setInForceOn] = useState("");
  const policies = useInsurancePoliciesQuery({
    ...(status === ALL ? {} : { status: [status] }),
    ...(inForceOn ? { in_force_on: inForceOn } : {}),
  });
  const columns = useMemo(() => getPoliciesColumns(showCompany), [showCompany]);
  const filtered = status !== ALL || inForceOn !== "";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="fleet-insurance-policies"
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={policies.data ?? []}
        getRowId={(row) => row.uuid}
        isLoading={policies.isLoading}
        onRowClick={(row) => router.push(policyHref(row.uuid))}
        emptyState={
          <div className="mx-auto flex max-w-md flex-col items-center gap-2 py-10 text-center">
            <IconShieldTick className="size-8 text-label-tertiary" aria-hidden="true" />
            <p className="text-base/6 font-medium text-label">
              {filtered ? "No policies match these filters" : "No policies yet"}
            </p>
            {filtered ? null : (
              <p className="text-sm/5 text-label-secondary">
                Add your auto liability policy first: unit notices, reports and the dispatch checks
                all start from it.
              </p>
            )}
          </div>
        }
        renderToolbarLeft={() => (
          <div className="flex items-center gap-2">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger
                className="h-9 w-[200px] max-w-full rounded-[10px] border-line bg-surface"
                aria-label="Filter by status"
              >
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All statuses</SelectItem>
                {POLICY_STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-sm/5 text-label-secondary">
              In force on
              <Input
                type="date"
                value={inForceOn}
                onChange={(event) => setInForceOn(event.target.value)}
                className="h-9 w-[160px] rounded-[10px] border-line bg-surface"
              />
            </label>
          </div>
        )}
        renderToolbarEnd={
          canManage ? (
            <>
              <Button asChild variant="outline" className="h-9 rounded-[10px]">
                <ScopedLink href={UPLOAD_CERTIFICATE_HREF}>
                  <IconUpload01 className="size-4" aria-hidden="true" />
                  Upload certificate
                </ScopedLink>
              </Button>
              <Button asChild className="h-9 rounded-[10px]">
                <ScopedLink href={NEW_POLICY_HREF}>
                  <IconPlus className="size-4" aria-hidden="true" />
                  Add policy
                </ScopedLink>
              </Button>
            </>
          ) : null
        }
        renderBeforeBody={
          <QueryFilterError
            isError={policies.isError}
            error={policies.error}
            fallback="Couldn't load the policies"
            onRetry={() => void policies.refetch()}
            isRetrying={policies.isFetching}
          />
        }
      />
    </div>
  );
}
