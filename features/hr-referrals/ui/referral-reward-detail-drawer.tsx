"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, Check, HandCoins, StickyNote, UserPlus } from "lucide-react";

import { useIsMobile } from "@/shared/hooks/use-mobile";
import { cn } from "@/shared/lib/cn";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/shared/ui/components/drawer";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";

import { formatBonusAmount, formatReferralDate } from "../lib/format";
import { ReferralRewardStatus } from "../model/types";
import type { ReferralRewardRead } from "../model/types";
import { PayRewardDialog } from "./pay-reward-dialog";
import { ReferralStatusBadge } from "./referral-status-badge";

export interface ReferralRewardDetailDrawerProps {
  /** Reward to show; null closes the drawer. */
  uuid: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: ReferralRewardRead | undefined;
  isLoading: boolean;
  isError: boolean;
}

/**
 * Referral payout detail — read-only drawer keyed on a reward uuid. The hero is
 * the bonus amount; the signature is a vertical lifecycle rail (created →
 * eligible → paid) where each reached step carries its own timestamp, so status
 * and timeline read as one device.
 */
export function ReferralRewardDetailDrawer({
  open,
  onOpenChange,
  data,
  isLoading,
  isError,
}: ReferralRewardDetailDrawerProps) {
  const isMobile = useIsMobile();

  const body = useMemo(() => {
    if (isLoading) {
      return (
        <div className="grid gap-6 py-2">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      );
    }
    if (isError || !data) {
      return (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          This referral payout could not be loaded.
        </div>
      );
    }
    return <DetailBody data={data} />;
  }, [isLoading, isError, data]);

  const title = (
    <span className="flex items-center gap-2">
      <UserPlus className="h-4 w-4 text-muted-foreground" aria-hidden />
      Referral payout
    </span>
  );

  const footer = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="ml-auto"
      onClick={() => onOpenChange(false)}
    >
      Close
    </Button>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
          <div className="max-h-[72vh] overflow-y-auto px-4 pb-2">{body}</div>
          <DrawerFooter className="flex-row items-center gap-2">{footer}</DrawerFooter>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden !max-w-xl">
        <SheetHeader className="mt-6 shrink-0">
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-1 py-2">{body}</div>
        <SheetFooter className="shrink-0 flex-row items-center gap-2 border-t pt-3">
          {footer}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ body --- */

function DetailBody({ data }: { data: ReferralRewardRead }) {
  const referrerName = data.referrer?.full_name?.trim() || data.referrer_driver?.full_name?.trim();
  const candidateName =
    data.candidate?.full_name?.trim() || data.referred_driver?.full_name?.trim();

  const [payOpen, setPayOpen] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <HeroAmount data={data} onPay={() => setPayOpen(true)} />

      <PayRewardDialog open={payOpen} onOpenChange={setPayOpen} reward={data} />

      <Relation referrerName={referrerName} candidateName={candidateName} />

      <LifecycleRail data={data} />

      {data.eligibility_note?.trim() ? (
        <section className="flex gap-3 rounded-xl border border-border/60 bg-muted/30 p-4">
          <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Eligibility note
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm">{data.eligibility_note.trim()}</p>
          </div>
        </section>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Last updated {formatReferralDate(data.updated_at)}
      </p>
    </div>
  );
}

/* The bonus amount is the reason this record exists — lead with it. */
function HeroAmount({ data, onPay }: { data: ReferralRewardRead; onPay: () => void }) {
  const isVoid = data.status === ReferralRewardStatus.void;
  // Only pending / eligible rewards can still be paid out.
  const payable =
    data.status === ReferralRewardStatus.pending || data.status === ReferralRewardStatus.eligible;
  const canPay = useCan(PERMISSIONS.REFERRAL_REWARD_PAY);

  return (
    <section
      className={cn(
        "rounded-xl border p-5",
        isVoid
          ? "bg-muted/30"
          : "bg-gradient-to-br from-emerald-50 to-background dark:from-emerald-950/20",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Bonus amount
        </span>
        <ReferralStatusBadge status={data.status} />
      </div>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <p
          className={cn(
            "text-4xl font-semibold tabular-nums tracking-tight",
            isVoid && "text-muted-foreground line-through",
          )}
        >
          {formatBonusAmount(data.bonus_amount)}
        </p>
        {payable && canPay ? (
          <Button type="button" size="sm" onClick={onPay}>
            <HandCoins className="mr-1.5 h-4 w-4" aria-hidden />
            Pay bonus
          </Button>
        ) : null}
      </div>
    </section>
  );
}

/* Referrer → candidate: the relationship is the heart of a referral. */
function Relation({
  referrerName,
  candidateName,
}: {
  referrerName: string | undefined;
  candidateName: string | undefined;
}) {
  return (
    <section className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border p-4">
      <Person eyebrow="Referrer" name={referrerName} />
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <Person eyebrow="Candidate" name={candidateName} align="right" />
    </section>
  );
}

function Person({
  eyebrow,
  name,
  align = "left",
}: {
  eyebrow: string;
  name: string | undefined;
  align?: "left" | "right";
}) {
  const isRight = align === "right";
  return (
    <div
      className={cn("flex min-w-0 items-center gap-2.5", isRight && "flex-row-reverse text-right")}
    >
      <Avatar className="h-9 w-9 shrink-0">
        <AvatarFallback className="text-xs font-medium">{initials(name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {eyebrow}
        </p>
        <p className="truncate text-sm font-medium">{name || "—"}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- lifecycle --- */

const RAIL_STEPS = [
  { key: ReferralRewardStatus.pending, label: "Created", dateKey: "created_at" },
  { key: ReferralRewardStatus.eligible, label: "Eligible", dateKey: "eligible_at" },
  { key: ReferralRewardStatus.paid, label: "Paid", dateKey: "paid_at" },
] as const;

const RAIL_ORDER: Record<string, number> = {
  [ReferralRewardStatus.pending]: 0,
  [ReferralRewardStatus.eligible]: 1,
  [ReferralRewardStatus.paid]: 2,
};

const CURRENT_NODE_CLASS: Record<string, string> = {
  [ReferralRewardStatus.pending]:
    "border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400 ring-amber-500/20",
  [ReferralRewardStatus.eligible]:
    "border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400 ring-sky-500/20",
  [ReferralRewardStatus.paid]:
    "border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ring-emerald-500/20",
};

function LifecycleRail({ data }: { data: ReferralRewardRead }) {
  const isVoid = data.status === ReferralRewardStatus.void;
  const currentIndex = isVoid ? -1 : (RAIL_ORDER[data.status] ?? 0);

  return (
    <section className="rounded-xl border p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Payout lifecycle
      </p>

      {isVoid ? (
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          This payout was voided and will not be paid out.
        </p>
      ) : null}

      <ol className={cn("relative", isVoid && "opacity-50")}>
        {RAIL_STEPS.map((step, i) => {
          const isDone = i < currentIndex;
          const isCurrent = i === currentIndex;
          const isLast = i === RAIL_STEPS.length - 1;
          const date = data[step.dateKey];

          return (
            <li key={step.key} className="relative flex gap-3 pb-5 last:pb-0">
              {/* connector */}
              {!isLast ? (
                <span
                  aria-hidden
                  className={cn(
                    "absolute left-[11px] top-6 h-[calc(100%-1.5rem)] w-px",
                    isDone ? "bg-emerald-500" : "bg-border",
                  )}
                />
              ) : null}

              {/* node */}
              <span
                aria-hidden
                className={cn(
                  "z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 bg-background",
                  isDone && "border-emerald-500 bg-emerald-500 text-white",
                  isCurrent && cn("ring-4", CURRENT_NODE_CLASS[step.key]),
                  !isDone && !isCurrent && "border-border text-transparent",
                )}
              >
                {isDone ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                )}
              </span>

              <div className="-mt-0.5 min-w-0">
                <p
                  className={cn(
                    "text-sm font-medium",
                    isCurrent
                      ? "text-foreground"
                      : isDone
                        ? "text-foreground"
                        : "text-muted-foreground",
                  )}
                >
                  {step.label}
                  {isCurrent ? (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">Current</span>
                  ) : null}
                </p>
                <p className="text-xs tabular-nums text-muted-foreground">
                  {date ? formatReferralDate(date) : isCurrent || isDone ? "—" : "Pending"}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function initials(name: string | undefined): string {
  const trimmed = name?.trim();
  if (!trimmed) return "—";
  const parts = trimmed.split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase() || trimmed.charAt(0).toUpperCase();
}
