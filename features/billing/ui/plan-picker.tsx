"use client";

import { useMemo, useState } from "react";
import { CircleCheck } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { Spinner } from "@/shared/ui/components/spinner";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { showApiErrorToast } from "@/shared/ui";

import { usePlansQuery } from "../hooks/use-billing-queries";
import { useCreateCheckoutSessionMutation } from "../hooks/use-billing-mutations";
import { formatCents } from "../lib/format-cents";

/** `PlanReadFeatures` is an opaque JSON blob — render it as a plain key/value list. */
const featureEntries = (features: unknown): [string, string][] => {
  if (!features || typeof features !== "object") return [];
  return Object.entries(features as Record<string, unknown>)
    .filter(([, value]) => value !== null && value !== undefined && value !== false)
    .map(([key, value]) => [key.replace(/_/g, " "), value === true ? "" : String(value)]);
};

export const PlanPicker = () => {
  const plansQuery = usePlansQuery();
  const checkoutMutation = useCreateCheckoutSessionMutation();
  const [pendingPlanUuid, setPendingPlanUuid] = useState<string | null>(null);
  const canUpdate = useCan(PERMISSIONS.BILLING_UPDATE);

  const plans = useMemo(
    () =>
      (plansQuery.data ?? [])
        .filter((plan) => plan.is_active !== false)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [plansQuery.data],
  );

  const handleSubscribe = (planUuid: string) => {
    setPendingPlanUuid(planUuid);
    checkoutMutation.mutate(
      // `billing_email` overrides the org's Stripe Customer email — no field
      // offers that yet, so omitted rather than round-tripped for no reason.
      { plan_uuid: planUuid },
      {
        onSuccess: (session) => {
          window.location.href = session.url;
        },
        onError: (error: unknown) => {
          // A 409 ("This organization already has an active subscription…")
          // arrives as the backend's own sentence — shown as-is, never
          // re-worded here.
          showApiErrorToast(error, "Could not start the checkout.");
          setPendingPlanUuid(null);
        },
      },
    );
  };

  if (plansQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner className="size-6 text-muted-foreground" aria-hidden />
      </div>
    );
  }

  if (plansQuery.isError) {
    return (
      <p className="text-sm text-destructive">
        {getApiErrorMessage(plansQuery.error, "Could not load the plans.")}
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {plans.map((plan) => {
        const isPending = checkoutMutation.isPending && pendingPlanUuid === plan.uuid;
        const isDisabled = !canUpdate || checkoutMutation.isPending;
        return (
          <Card key={plan.uuid} className="flex flex-col rounded-xl border-line shadow-none">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <Badge variant="outline" className="uppercase">
                  {plan.tier}
                </Badge>
              </div>
              {plan.description ? <CardDescription>{plan.description}</CardDescription> : null}
            </CardHeader>
            <CardContent className="flex-1 space-y-4">
              <div>
                <span className="text-2xl font-semibold tabular-nums">
                  {formatCents(plan.unit_amount, plan.currency)}
                </span>
                <span className="text-sm text-muted-foreground">
                  {" "}
                  / {plan.unit ?? "truck"} / {plan.interval ?? "month"}
                </span>
              </div>
              {featureEntries(plan.features).length > 0 ? (
                <ul className="space-y-1.5 text-sm">
                  {featureEntries(plan.features).map(([label, value]) => (
                    <li key={label} className="flex items-start gap-2 capitalize">
                      <CircleCheck
                        className="mt-0.5 size-4 shrink-0 text-emerald-600"
                        aria-hidden
                      />
                      <span>
                        {label}
                        {value ? `: ${value}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </CardContent>
            <CardFooter>
              <Button
                type="button"
                className="w-full"
                disabled={isDisabled}
                onClick={() => handleSubscribe(plan.uuid)}
              >
                {isPending ? (
                  <>
                    <Spinner className="me-2 size-4" aria-hidden /> Redirecting…
                  </>
                ) : (
                  "Subscribe"
                )}
              </Button>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
};
