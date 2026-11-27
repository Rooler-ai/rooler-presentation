"use client";

import dynamic from "next/dynamic";

import { LazyBoundary } from "@/shared/ui/error-boundary";

import type { CreateDialogKey } from "../model/create-targets";

/* Each opener is its own chunk: the top bar renders on every page, these forms
   render on almost none. `ssr: false` because every one of them is a portalled
   client dialog. The loader returns the component itself (not `{ default }`)
   so `next/dynamic` keeps each one's prop types, and `{ ssr: false }` is
   written out at every call — the SWC transform only accepts an object
   literal there, never a shared constant. */

const CreateBrokerModal = dynamic(
  () => import("@/entities/broker").then((m) => m.CreateBrokerModal),
  { ssr: false },
);
const ContactFormDrawer = dynamic(
  () => import("@/features/contacts").then((m) => m.ContactFormDrawer),
  { ssr: false },
);
const CreatePlaceDrawer = dynamic(
  () => import("@/features/place").then((m) => m.CreatePlaceDrawer),
  { ssr: false },
);
const CreateCandidateDialog = dynamic(
  () => import("@/features/hr-candidates").then((m) => m.CreateCandidateDialog),
  { ssr: false },
);
const DepartmentFormDrawer = dynamic(
  () => import("@/features/departments").then((m) => m.DepartmentFormDrawer),
  { ssr: false },
);
const GeneralIssueFormDrawer = dynamic(
  () => import("@/features/general-issues").then((m) => m.GeneralIssueFormDrawer),
  { ssr: false },
);
const FuelStopFormDialog = dynamic(
  () => import("@/features/fuel").then((m) => m.FuelStopFormDialog),
  { ssr: false },
);
const TransactionFormDialog = dynamic(
  () => import("@/features/accounting/transactions").then((m) => m.TransactionFormDialog),
  { ssr: false },
);
/* One dialog for both balance kinds — `ownerKind` picks the driver or vendor
   picker, which the menu row decides. */
const DriverBalanceCreateDialog = dynamic(
  () => import("@/features/accounting/ap").then((m) => m.DriverBalanceCreateDialog),
  { ssr: false },
);
const FinancialTypeFormDialog = dynamic(
  () => import("@/features/accounting/financial-types").then((m) => m.FinancialTypeFormDialog),
  { ssr: false },
);

export type CreateDialogHostProps = {
  /** The opener to show; `null` mounts nothing. */
  dialog: CreateDialogKey | null;
  /**
   * The menu's "For company" pick, preset in a company-owned dialog's company
   * field (`null` = none: the field asks under several companies, and is
   * hidden under one).
   */
  companyUuid?: string | null;
  onClose: () => void;
};

/**
 * Mounts the one create dialog the menu asked for.
 *
 * Only the selected opener is rendered, so every open is a fresh instance.
 * That matters: several of these forms reset on unmount rather than on close
 * (`CreateBrokerModal`'s Cancel path skips its own reset), and a host that
 * kept them all mounted under the always-present top bar would hand the user
 * yesterday's half-typed form.
 */
export function CreateDialogHost({ dialog, companyUuid = null, onClose }: CreateDialogHostProps) {
  if (!dialog) return null;

  // Each opener closes through the same path, so the host forgets it and the
  // chunk unmounts.
  const onOpenChange = (open: boolean) => {
    if (!open) onClose();
  };

  return (
    <LazyBoundary name="create-new-menu-dialog">
      {dialog === "broker" ? <CreateBrokerModal open onOpenChange={onOpenChange} /> : null}
      {dialog === "contact" ? <ContactFormDrawer open onOpenChange={onOpenChange} /> : null}
      {dialog === "place" ? (
        <CreatePlaceDrawer
          open
          onOpenChange={onOpenChange}
          title="Create New Place"
          description="Add a new place to your system. Fill in the required information below."
          // The drawer does not close itself on success — it leaves that to the
          // caller, the way the Places board does.
          onCreated={onClose}
        />
      ) : null}
      {dialog === "candidate" ? <CreateCandidateDialog open onOpenChange={onOpenChange} /> : null}
      {dialog === "department" ? <DepartmentFormDrawer open onOpenChange={onOpenChange} /> : null}
      {dialog === "generalIssue" ? (
        <GeneralIssueFormDrawer
          open
          mode="create"
          onOpenChange={onOpenChange}
          companyUuid={companyUuid}
        />
      ) : null}
      {dialog === "fuelStop" ? <FuelStopFormDialog open onOpenChange={onOpenChange} /> : null}
      {dialog === "transaction" ? <TransactionFormDialog open onOpenChange={onOpenChange} /> : null}
      {dialog === "vendorBalance" ? (
        <DriverBalanceCreateDialog
          open
          ownerKind="vendor"
          onOpenChange={onOpenChange}
          defaultCompanyUuid={companyUuid}
        />
      ) : null}
      {dialog === "driverBalance" ? (
        <DriverBalanceCreateDialog open ownerKind="driver" onOpenChange={onOpenChange} />
      ) : null}
      {/* No `financialType` prop = create mode. */}
      {dialog === "financialType" ? (
        <FinancialTypeFormDialog
          open
          onOpenChange={onOpenChange}
          defaultCompanyUuid={companyUuid}
        />
      ) : null}
    </LazyBoundary>
  );
}
