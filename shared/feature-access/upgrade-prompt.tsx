"use client";

import type { PlanKey } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useOrgOptional } from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { IconLock01 } from "@/shared/ui/icons";
import { ScopedLink } from "@/shared/ui/scoped-link";

import { useUpgradePromptStore, type UpgradeReason } from "./upgrade-prompt-store";

/** Customer-facing plan names; the wire keys stay lowercase. */
export const PLAN_LABELS: Record<PlanKey, string> = {
  basic: "Basic",
  pro: "Pro",
  enterprise: "Enterprise",
};

const planLabel = (plan: PlanKey | null | undefined) => (plan ? PLAN_LABELS[plan] : null);

/** The sentence pair for a reason — shared by the inline prompt and the dialog. */
const upgradeCopy = (reason: UpgradeReason, canUpgrade: boolean) => {
  const plan = reason.kind === "plan_required" ? planLabel(reason.requiredPlan) : null;
  const title =
    reason.kind === "limit_reached"
      ? "Plan limit reached"
      : plan
        ? `Available on the ${plan} plan`
        : "Not included in your plan";
  const what =
    reason.kind === "limit_reached"
      ? `Your plan allows up to ${reason.max ?? "a limited number of"} ${reason.limit.replace(/_/g, " ")}.`
      : plan
        ? `This feature is part of the ${plan} plan.`
        : "This feature is not part of your current plan.";
  const action = canUpgrade
    ? "Upgrade your plan to use it."
    : "Ask your company admin to upgrade the plan.";
  return { title, description: `${what} ${action}` };
};

/**
 * The upsell shown where a plan-locked feature would be (ADR 0005 §5). A
 * locked feature is the one deliberate exception to "hide, never disable":
 * the customer can act on it. Members with billing access get the Upgrade
 * button; everyone else is told whom to ask.
 */
export function UpgradePrompt({
  requiredPlan,
  feature,
  className,
}: {
  requiredPlan: PlanKey | null | undefined;
  feature?: string;
  className?: string;
}) {
  const canUpgrade = useCan(PERMISSIONS.BILLING_UPDATE);
  // Off `/[org]` (a global route) there is no billing page to link to.
  const org = useOrgOptional();
  const { title, description } = upgradeCopy(
    { kind: "plan_required", feature, requiredPlan: requiredPlan ?? null },
    canUpgrade,
  );

  return (
    <section
      className={cn(
        "flex flex-col items-start gap-3 rounded-xl border border-dashed border-line bg-surface-card p-4",
        className,
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-surface-tertiary">
        <IconLock01 className="size-5 text-label" />
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="text-base/6 font-semibold text-label">{title}</h3>
        <p className="text-sm/5 text-label-secondary">{description}</p>
      </div>
      {canUpgrade && org ? (
        <Button asChild className="h-9 rounded-[10px]">
          <ScopedLink href="/company-settings/billing">Upgrade plan</ScopedLink>
        </Button>
      ) : null}
    </section>
  );
}

/**
 * The app's one upgrade dialog — mounted once in the root layout and opened
 * by `openUpgradePrompt(reason)`: from the shared `402` mapping (a request the
 * backend refused for the plan) or from a locked navigation entry.
 */
export function UpgradePromptDialog() {
  const reason = useUpgradePromptStore((s) => s.reason);
  const close = useUpgradePromptStore((s) => s.close);
  const canUpgrade = useCan(PERMISSIONS.BILLING_UPDATE);
  // Mounted in the root layout: off `/[org]` there is no billing page to link to.
  const org = useOrgOptional();

  if (!reason) return null;
  const { title, description } = upgradeCopy(reason, canUpgrade);

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : close())}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader className="items-start gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-surface-tertiary">
            <IconLock01 className="size-5 text-label" />
          </span>
          <DialogTitle className="text-base/6 font-semibold text-label">{title}</DialogTitle>
          <DialogDescription className="text-sm/5 text-label-secondary">
            {description}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" className="h-9 rounded-[10px]" onClick={close}>
            Close
          </Button>
          {canUpgrade && org ? (
            <Button asChild className="h-9 rounded-[10px]" onClick={close}>
              <ScopedLink href="/company-settings/billing">Upgrade plan</ScopedLink>
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
