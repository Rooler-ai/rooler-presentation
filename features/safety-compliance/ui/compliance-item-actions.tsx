"use client";

import { useState, type ReactNode } from "react";

import { companyHref } from "@/entities/safety";
import type { ComplianceItemRead, ItemAction } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowNarrowUpRight, IconUpload01 } from "@/shared/ui/icons";

import { useRunComplianceAction } from "../hooks/use-compliance-mutations";
import { resolveComplianceLink } from "../lib/action-link";
import { confirmActionRequest } from "../lib/action-request";
import { CONFIRM_STEP_KEYS } from "../lib/board-columns";

import { ComplianceActionDialog } from "./compliance-action-dialog";
import {
  ComplianceLicenseKindDialog,
  SET_LICENSE_KIND_ACTION,
} from "./compliance-license-kind-dialog";

/** The mockup's inline line for an unticked checkbox (the backend's 422 says the same). */
const UNCHECKED_MESSAGE: Record<string, string> = {
  accept: "Confirm the examiner is on the National Registry first.",
  accept_cdl_for_road_test:
    "Confirm what he drives first. A CDL can’t replace the road test for doubles, triples or a tank.",
};

export const complianceActionButtonClass = "min-h-10 rounded-lg px-3.5 font-medium shadow-none";

const linkClass =
  "inline-flex min-h-10 items-center gap-1 rounded-lg px-3 text-sm font-medium text-primary hover:underline";

/** An item's link action as an `<a>` / `<ScopedLink>` (null when the target can't be built). */
export function ComplianceActionLink({
  item,
  action,
  className,
  onClick,
}: {
  item: ComplianceItemRead;
  action: ItemAction;
  className?: string;
  onClick?: (event: React.MouseEvent) => void;
}) {
  const { driverPageHref, candidatePageHref, issuePageHref } = useEntityDetailUrlOpeners();
  const target = resolveComplianceLink(item, action, {
    app: companyHref,
    driver: driverPageHref,
    candidate: candidatePageHref,
    issue: issuePageHref,
  });
  if (!target) return null;
  return target.external ? (
    <a
      href={target.href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(linkClass, className)}
      onClick={onClick}
    >
      {action.label}
      <IconArrowNarrowUpRight className="size-3.5" aria-hidden />
    </a>
  ) : (
    <ScopedLink href={target.href} className={cn(linkClass, className)} onClick={onClick}>
      {action.label}
    </ScopedLink>
  );
}

export interface ComplianceItemActionsProps {
  item: ComplianceItemRead;
  onNextItem?: (next: ComplianceItemRead) => void;
  /** Drawn at the start of the action row (the old card puts the CFR chips there). */
  leading?: ReactNode;
  className?: string;
}

/**
 * An item's own actions, all of them: the confirmation checkbox, the confirm
 * actions (the CDL-for-road-test one as a step of its own with "Back"), the
 * upload / command actions through `ComplianceActionDialog` (`set_license_kind`
 * through the shared license-kind dialog), the links, and
 * the inline error line for a 409 / 422. Shared by the list card and the
 * item dialog.
 */
export function ComplianceItemActions({
  item,
  onNextItem,
  leading,
  className,
}: ComplianceItemActionsProps) {
  const canUpdate = useCan(PERMISSIONS.COMPLIANCE_UPDATE);
  const run = useRunComplianceAction(onNextItem);

  const [confirmed, setConfirmed] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogAction, setDialogAction] = useState<ItemAction | null>(null);

  const actions = item.actions ?? [];
  const stepAction = actions.find((a) => a.kind === "confirm" && CONFIRM_STEP_KEYS.has(a.key));
  const showCheckbox = canUpdate && Boolean(item.confirm) && (!stepAction || confirmStep);
  const visibleActions = confirmStep && stepAction ? [stepAction] : actions;
  const firstRunnable = visibleActions.find((a) => a.kind !== "link");

  const runConfirm = (action: ItemAction) => {
    if (item.confirm && !confirmed) {
      setError(UNCHECKED_MESSAGE[action.key] ?? `Tick “${item.confirm.label}” first.`);
      return;
    }
    setError(null);
    run.mutate(
      {
        itemUuid: item.uuid,
        actionKey: action.key,
        request: confirmActionRequest(item.confirm?.key),
      },
      {
        // The 409 / 422 sentence goes under the actions, as the mockup's error line.
        // A 409 (already resolved) also toasts: the refetch takes this item away.
        onError: (failure) => {
          setError(getApiErrorMessage(failure, "Couldn't save that."));
          if (httpStatusOf(failure) === 409) showApiErrorToast(failure, "Couldn't save that.");
        },
      },
    );
  };

  const onAction = (action: ItemAction) => {
    if (action.kind === "confirm") {
      if (stepAction && action.key === stepAction.key && !confirmStep) {
        setConfirmStep(true);
        setError(null);
        return;
      }
      runConfirm(action);
      return;
    }
    setError(null);
    setDialogAction(action);
  };

  const renderAction = (action: ItemAction) => {
    if (action.kind === "link") {
      return <ComplianceActionLink key={action.key} item={item} action={action} />;
    }
    if (!canUpdate) return null;
    const primary = action === firstRunnable;
    const busy = run.isPending && run.variables?.actionKey === action.key;
    return (
      <Button
        key={action.key}
        type="button"
        variant={primary ? "default" : "outline"}
        className={cn(complianceActionButtonClass, !primary && "border-line bg-surface")}
        disabled={run.isPending}
        onClick={() => onAction(action)}
      >
        {busy ? <Spinner className="size-4" /> : null}
        {action.kind === "upload" ? <IconUpload01 className="size-4" aria-hidden /> : null}
        {action.label}
      </Button>
    );
  };

  const hasActions = showCheckbox || visibleActions.some((a) => a.kind === "link" || canUpdate);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {leading || hasActions ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {leading}
          {hasActions ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {showCheckbox && item.confirm ? (
                <label className="flex min-h-10 items-center gap-2 text-[13px] text-label">
                  <Checkbox
                    className="size-[18px]"
                    checked={confirmed}
                    onCheckedChange={(checked) => {
                      setConfirmed(checked === true);
                      setError(null);
                    }}
                  />
                  {item.confirm.label}
                </label>
              ) : null}
              {visibleActions.map(renderAction)}
              {confirmStep ? (
                <Button
                  type="button"
                  variant="outline"
                  className={cn(complianceActionButtonClass, "border-line bg-surface")}
                  disabled={run.isPending}
                  onClick={() => {
                    setConfirmStep(false);
                    setConfirmed(false);
                    setError(null);
                  }}
                >
                  Back
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-[13px] text-accent-red">
          {error}
        </p>
      ) : null}

      {dialogAction?.key === SET_LICENSE_KIND_ACTION ? (
        <ComplianceLicenseKindDialog
          item={item}
          onNextItem={onNextItem ?? (() => undefined)}
          onClose={() => setDialogAction(null)}
        />
      ) : dialogAction ? (
        <ComplianceActionDialog
          item={item}
          action={dialogAction}
          onNextItem={onNextItem ?? (() => undefined)}
          onClose={() => setDialogAction(null)}
        />
      ) : null}
    </div>
  );
}
