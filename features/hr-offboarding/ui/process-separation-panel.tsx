"use client";

import type { ReactNode } from "react";
import { AlertTriangle, Pencil } from "lucide-react";

import { formatDate, formatDateTime, formatMoney } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/components/alert";
import { Button } from "@/shared/ui/components/button";

import {
  missingDetailLabel,
  rehireEligibilityLabel,
  separationKindLabel,
} from "../model/separation";
import type { OffboardingProcessRead } from "../model/types";

export interface ProcessSeparationPanelProps {
  process: OffboardingProcessRead;
  onEdit: () => void;
}

/** What the API says about the separation: alerts, the money, the details. Nothing is computed here. */
export function ProcessSeparationPanel({ process, onEdit }: ProcessSeparationPanelProps) {
  const canUpdate = useCan(PERMISSIONS.OFFBOARDING_UPDATE);
  const missing = process.missing_details ?? [];
  const warnings = process.warnings ?? [];
  const money = process.final_money;

  return (
    <div className="flex flex-col gap-4">
      {process.cancelled_at ? (
        <Alert>
          <AlertTitle>Cancelled {formatDateTime(process.cancelled_at)}</AlertTitle>
          {process.cancel_reason ? (
            <AlertDescription>{process.cancel_reason}</AlertDescription>
          ) : null}
        </Alert>
      ) : null}

      {missing.length > 0 ? (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Separation details missing</AlertTitle>
          <AlertDescription>
            {missing.map(missingDetailLabel).join(", ")}
            {canUpdate ? " — fill them in below." : ""}
          </AlertDescription>
        </Alert>
      ) : null}

      {warnings.map((warning) => (
        <Alert key={warning}>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{warning}</AlertDescription>
        </Alert>
      ))}

      {money ? (
        <section className="rounded-lg border border-line p-4">
          <p className="text-xs text-label-secondary">Net to driver</p>
          <p className="text-2xl font-semibold tabular-nums text-label">
            {formatMoney(money.net_to_driver)}
          </p>
          <div className="mt-1 flex gap-4 text-xs tabular-nums text-label-secondary">
            <span>Escrow held {formatMoney(money.escrow_held)}</span>
            <span>Owed {formatMoney(money.owed)}</span>
          </div>
          {(money.items ?? []).length > 0 ? (
            <ul className="mt-3 divide-y divide-line">
              {(money.items ?? []).map((item, index) => (
                <li
                  key={`${item.kind}-${index}`}
                  className="flex items-baseline justify-between gap-4 py-2 text-sm"
                >
                  <span className="min-w-0 text-label">{item.label}</span>
                  <span className="shrink-0 tabular-nums text-label">
                    {formatMoney(item.amount)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <section className="rounded-lg border border-line p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-label">Separation details</h2>
          {canUpdate ? (
            <Button variant="outline" size="sm" className="h-8" onClick={onEdit}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit
            </Button>
          ) : null}
        </div>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label="Last working day" value={formatDate(process.effective_on)} />
          <Detail label="Last day worked" value={formatDate(process.last_day_worked)} />
          <Detail label="Kind" value={separationKindLabel(process.separation_kind)} />
          <Detail label="Re-hire" value={rehireEligibilityLabel(process.rehire_eligibility)} />
          {process.eligible_after_on ? (
            <Detail label="Can be re-hired from" value={formatDate(process.eligible_after_on)} />
          ) : null}
          {process.retain_file_until ? (
            <Detail label="Keep the file until" value={formatDate(process.retain_file_until)} />
          ) : null}
          {process.separation_note ? (
            <Detail label="Internal note" value={process.separation_note} wide />
          ) : null}
        </dl>
      </section>
    </div>
  );
}

function Detail({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2 lg:col-span-3" : undefined}>
      <dt className="text-xs text-label-secondary">{label}</dt>
      <dd className="whitespace-pre-wrap text-sm text-label">{value}</dd>
    </div>
  );
}
