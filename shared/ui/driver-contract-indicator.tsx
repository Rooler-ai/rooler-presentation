"use client";

import { HoverPrefetchLink } from "./hover-prefetch-link";
import { TriangleAlert } from "lucide-react";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import {
  getDriverContractIndicatorClasses,
  getDriverContractIndicatorLabel,
  getDriverContractIndicatorText,
} from "@/shared/lib/driver-contract-indicators";

export interface DriverContractIndicatorProps {
  contractType?: string | null;
  /** `false` → the driver has no active contract (backend no longer hides them). */
  hasActiveContract?: boolean;
  /**
   * Pass both to make the pill a link to the contract (BAC-385): the driver
   * whose page hosts it, and the contract uuid that says one exists. Either
   * missing → plain, unlinked pill, exactly as before.
   */
  driverUuid?: string | null;
  contractUuid?: string | null;
  /**
   * `pill` — the boards' tinted square chip (default).
   * `circle` — the design-refresh 24px round badge, coloured letter on the card
   * background (dispatch calendar driver cell, Figma 5011:82187).
   */
  variant?: "pill" | "circle";
}

/**
 * Keeps the indicator hoverable inside a `CommandItem` (entity-picker rows),
 * whose base styles kill pointer events on every descendant `svg` and on the
 * whole row once it is disabled — which is exactly the no-contract row the
 * tooltip has to explain. A no-op anywhere else.
 */
const hoverable = "pointer-events-auto";

/**
 * The pill as a link to the driver's HR tab — the contract view, since there is
 * no contract detail page of our own. Rendered conditionally so the hook (and
 * its `useSearchParams`) never runs for the plain, unlinked pill.
 */
function ContractPageLink({
  driverUuid,
  children,
}: {
  driverUuid: string;
  children: React.ReactNode;
}) {
  const { driverContractPageHref } = useEntityDetailUrlOpeners();
  const href = driverContractPageHref(driverUuid);
  if (href === "#") return <>{children}</>;
  return (
    <HoverPrefetchLink
      href={href}
      className="inline-flex shrink-0"
      aria-label="Open contract"
      /* The pill sits inside clickable board cells — the link is the click. */
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </HoverPrefetchLink>
  );
}

/**
 * Slot to the LEFT of a driver name on the boards:
 * - active contract → compact type pill (C / C% / L/O / …), tooltip = full type;
 * - no active contract → amber alert triangle, tooltip "No active contract";
 * - nothing to show → renders null.
 */
export function DriverContractIndicator({
  contractType,
  hasActiveContract = true,
  driverUuid,
  contractUuid,
  variant = "pill",
}: DriverContractIndicatorProps) {
  if (!hasActiveContract) {
    return (
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            {/* A span, not the icon itself: an `svg` trigger gets no hover inside
                a picker row. */}
            <span className={cn("inline-flex shrink-0", hoverable)} aria-label="No active contract">
              <TriangleAlert className="h-4 w-4 shrink-0 text-amber-500" aria-hidden />
            </span>
          </TooltipTrigger>
          <TooltipContent>No active contract</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  const text = getDriverContractIndicatorText(contractType);
  const pillClassName = getDriverContractIndicatorClasses(contractType);
  if (!text || !pillClassName) return null;
  // The circle keeps only the type's letter colour: border and fill go neutral.
  const className =
    variant === "circle"
      ? cn(
          pillClassName,
          "h-6 min-w-6 rounded-full border-line bg-surface-card px-1 text-xs leading-none",
        )
      : pillClassName;

  const linked = Boolean(driverUuid && contractUuid);
  const pill = (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={cn(className, hoverable, linked && "cursor-pointer hover:underline")}>
            {text}
          </span>
        </TooltipTrigger>
        <TooltipContent>{getDriverContractIndicatorLabel(contractType)}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );

  return linked ? <ContractPageLink driverUuid={driverUuid!}>{pill}</ContractPageLink> : pill;
}
