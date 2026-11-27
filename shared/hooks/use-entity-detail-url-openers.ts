"use client";

import { useCallback } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { buildFromParam, DRIVER_DETAIL_HR_TAB, DRIVER_DETAIL_TAB_PARAM } from "@/shared/lib";
import { scopedHref, useCompanySelection, useOrgOptional } from "@/shared/tenancy";
import { useScopedRouter } from "@/shared/ui/use-scoped-router";

export type EntityDetailUrlOpeners = {
  onOpenDriver: (driverId: string) => void;
  /** URL of the driver's detail page, `?from=` included — for link cells. */
  driverPageHref: (driverId: string) => string;
  /**
   * URL of the driver's contract — their HR tab, since there is no contract
   * detail page of our own (BAC-385). Gate the link on a contract actually
   * existing (`contract_uuid`); the tab itself is always there.
   */
  driverContractPageHref: (driverId: string) => string;
  /**
   * Opens the truck detail PAGE (`?from=` back-link included). The truck
   * drawer is gone — every mention navigates, like drivers.
   */
  onOpenTruck: (truckId: string) => void;
  /**
   * URL of the truck's full detail page, `?from=` included. Prefer this over
   * `onOpenTruckPage` wherever the affordance can be a real link — the row then
   * also opens in a new tab, and the browser shows the target on hover.
   */
  truckPageHref: (truckId: string) => string;
  /** Alias of `onOpenTruck`, kept for callers wired before the drawer died. */
  onOpenTruckPage: (truckId: string) => void;
  /**
   * Opens the trailer detail PAGE (`?from=` back-link included). The trailer
   * drawer — the last entity drawer standing — is gone too; every mention
   * navigates, like trucks and drivers.
   */
  onOpenTrailer: (trailerId: string) => void;
  /**
   * URL of the trailer's full detail page, `?from=` included — the trailer's
   * counterpart to `truckPageHref`. Prefer it over `onOpenTrailer` wherever
   * the affordance can be a real link.
   */
  trailerPageHref: (trailerId: string) => string;
  onOpenLoad: (loadId: string) => void;
  /**
   * URL of the load-details page, `?from=` included — the link counterpart of
   * `onOpenLoad`, for places where the load reference can be a real `<a>`.
   */
  loadPageHref: (loadId: string) => string;
  /** Navigates to the broker's full detail page (`?from=` included). */
  onOpenBroker: (brokerId: string) => void;
  /** URL of the broker detail page — the link counterpart of `onOpenBroker`. */
  brokerPageHref: (brokerId: string) => string;
  /** Navigates to the claim's full detail page (`?from=` included). */
  onOpenClaim: (claimId: string) => void;
  /** URL of the claim detail page — the link counterpart of `onOpenClaim`. */
  claimPageHref: (claimId: string) => string;
  /** Navigates to the vendor's full detail page (`?from=` included). */
  onOpenVendor: (vendorId: string) => void;
  /** URL of the vendor detail page — the link counterpart of `onOpenVendor`. */
  vendorPageHref: (vendorId: string) => string;
  /** Navigates to the work order's full detail page (`?from=` included). */
  onOpenWorkOrder: (workOrderId: string) => void;
  /** URL of the work order detail page — the link counterpart of `onOpenWorkOrder`. */
  workOrderPageHref: (workOrderId: string) => string;
  /** Navigates to the dispatcher's full detail page (`?from=` included). */
  onOpenDispatcher: (dispatcherId: string) => void;
  /** URL of the dispatcher detail page — the link counterpart of `onOpenDispatcher`. */
  dispatcherPageHref: (dispatcherId: string) => string;
  /** Navigates to the HR candidate's full detail page (`?from=` included). */
  onOpenCandidate: (candidateId: string) => void;
  /** URL of the candidate detail page — the link counterpart of `onOpenCandidate`. */
  candidatePageHref: (candidateId: string) => string;
  /**
   * Detail-page URL for a voice call's owner (`owner_type` + `owner_uuid`),
   * or `null` for types that have no page of their own (`user`, `contact`)
   * — render those as text. Case-insensitive on the type (legacy rows).
   */
  voiceCallOwnerHref: (
    ownerType: string | null | undefined,
    ownerUuid: string | null | undefined,
  ) => string | null;
  /** Navigates to the fleet task's full detail page (`?from=` included). */
  onOpenIssue: (issueId: string) => void;
  /** URL of the fleet task detail page — the link counterpart of `onOpenIssue`. */
  issuePageHref: (issueId: string) => string;
  /** Navigates to the department's detail page under Administration (`?from=` included). */
  onOpenDepartment: (departmentId: string) => void;
  /** URL of the department detail page — the link counterpart of `onOpenDepartment`. */
  departmentPageHref: (departmentId: string) => string;
  /** URL of the department's read-only page under General (`?from=` included). */
  generalDepartmentPageHref: (departmentId: string) => string;
  /** Navigates to the maintenance record's full detail page (`?from=` included). */
  onOpenMaintenance: (maintenanceId: string) => void;
  /** URL of the maintenance detail page — the link counterpart of `onOpenMaintenance`. */
  maintenancePageHref: (maintenanceId: string) => string;
  /** Navigates to the invoice's detail page (`?from=` included). */
  onOpenInvoice: (invoiceUuid: string) => void;
  /**
   * URL of the invoice detail page — the link counterpart of `onOpenInvoice`.
   * Keyed on the invoice's own uuid (`ArInvoiceRead.uuid`, a load's
   * `invoice_uuid`), never the load's.
   */
  invoicePageHref: (invoiceUuid: string) => string;
};

/**
 * Navigation helpers for entity detail pages. Every entity drawer is gone —
 * the last one (trailer) included — so each opener navigates to the full
 * page; leftover `?driver=`/`?truck=`/`?trailer=`/… links legacy-forward in
 * `EntityDetailPanels`.
 *
 * Every `*PageHref` is fully scoped (`/{org}/<section>/<id>?from=…&company=…`),
 * so it works as a plain `<a href>`, in `window.open` and in `ScopedLink`
 * alike (scoping an already scoped href is a no-op).
 */
export const useEntityDetailUrlOpeners = (): EntityDetailUrlOpeners => {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const org = useOrgOptional();
  const selection = useCompanySelection();
  const router = useScopedRouter();

  /**
   * URL of an entity that has graduated from the drawer to a full detail page,
   * carrying `?from=` so that page's back arrow returns to this exact URL —
   * filters, search, sort and the company selection included — and the
   * selection itself. `#` is the defensive fallback outside `/[org]`
   * (consumers render plain text for it), which would mean we are off the
   * tenant shell.
   */
  const entityPageHref = useCallback(
    (section: string, entityId: string) => {
      if (!org) return "#";
      // Nested-`from` stripping and the length cap live in the shared helper;
      // an over-long origin simply omits the parameter.
      const from = buildFromParam(pathname, searchParams);
      const path = `/${section}/${entityId}${from ? `?from=${encodeURIComponent(from)}` : ""}`;
      return scopedHref(org.slug, path, selection);
    },
    [org, pathname, searchParams, selection],
  );

  const driverPageHref = useCallback(
    (driverId: string) => entityPageHref("hr/drivers", driverId),
    [entityPageHref],
  );

  const onOpenDriver = useCallback(
    (driverId: string) => {
      const href = driverPageHref(driverId);
      if (href !== "#") router.push(href);
    },
    [router, driverPageHref],
  );

  /* The driver page's own tab param rides along with `?from=`, exactly as the
     load's invoice tab does below. */
  const driverContractPageHref = useCallback(
    (driverId: string) => {
      const href = driverPageHref(driverId);
      if (href === "#") return "#";
      const separator = href.includes("?") ? "&" : "?";
      return `${href}${separator}${DRIVER_DETAIL_TAB_PARAM}=${DRIVER_DETAIL_HR_TAB}`;
    },
    [driverPageHref],
  );

  const truckPageHref = useCallback(
    (truckId: string) => entityPageHref("fleet/trucks", truckId),
    [entityPageHref],
  );

  const onOpenTruck = useCallback(
    (truckId: string) => {
      const href = truckPageHref(truckId);
      if (href !== "#") router.push(href);
    },
    [router, truckPageHref],
  );

  const onOpenTruckPage = onOpenTruck;

  const trailerPageHref = useCallback(
    (trailerId: string) => entityPageHref("fleet/trailers", trailerId),
    [entityPageHref],
  );

  const onOpenTrailer = useCallback(
    (trailerId: string) => {
      const href = trailerPageHref(trailerId);
      if (href !== "#") router.push(href);
    },
    [router, trailerPageHref],
  );

  const issuePageHref = useCallback(
    (issueId: string) => entityPageHref("fleet/issues", issueId),
    [entityPageHref],
  );

  const departmentPageHref = useCallback(
    (departmentId: string) => entityPageHref("company-settings/departments", departmentId),
    [entityPageHref],
  );

  const onOpenDepartment = useCallback(
    (departmentId: string) => {
      const href = departmentPageHref(departmentId);
      if (href !== "#") router.push(href);
    },
    [router, departmentPageHref],
  );

  const generalDepartmentPageHref = useCallback(
    (departmentId: string) => entityPageHref("general/department", departmentId),
    [entityPageHref],
  );

  const maintenancePageHref = useCallback(
    (maintenanceId: string) => entityPageHref("fleet/maintenance", maintenanceId),
    [entityPageHref],
  );

  const onOpenMaintenance = useCallback(
    (maintenanceId: string) => {
      const href = maintenancePageHref(maintenanceId);
      if (href !== "#") router.push(href);
    },
    [router, maintenancePageHref],
  );

  const dispatcherPageHref = useCallback(
    (dispatcherId: string) => entityPageHref("hr/dispatchers", dispatcherId),
    [entityPageHref],
  );

  const onOpenDispatcher = useCallback(
    (dispatcherId: string) => {
      const href = dispatcherPageHref(dispatcherId);
      if (href !== "#") router.push(href);
    },
    [router, dispatcherPageHref],
  );

  const candidatePageHref = useCallback(
    (candidateId: string) => entityPageHref("hr/candidates", candidateId),
    [entityPageHref],
  );

  const onOpenCandidate = useCallback(
    (candidateId: string) => {
      const href = candidatePageHref(candidateId);
      if (href !== "#") router.push(href);
    },
    [router, candidatePageHref],
  );

  const voiceCallOwnerHref = useCallback(
    (ownerType: string | null | undefined, ownerUuid: string | null | undefined) => {
      if (!ownerType || !ownerUuid) return null;
      switch (ownerType.toLowerCase()) {
        case "driver":
          return entityPageHref("hr/drivers", ownerUuid);
        case "candidate":
          return entityPageHref("hr/candidates", ownerUuid);
        case "broker":
          return entityPageHref("customers/brokers", ownerUuid);
        case "vendor":
          return entityPageHref("customers/vendors", ownerUuid);
        case "issue":
          return entityPageHref("fleet/issues", ownerUuid);
        default:
          return null;
      }
    },
    [entityPageHref],
  );

  const onOpenIssue = useCallback(
    (issueId: string) => {
      const href = issuePageHref(issueId);
      if (href !== "#") router.push(href);
    },
    [router, issuePageHref],
  );

  const workOrderPageHref = useCallback(
    (workOrderId: string) => entityPageHref("fleet/work-orders", workOrderId),
    [entityPageHref],
  );

  const onOpenWorkOrder = useCallback(
    (workOrderId: string) => {
      const href = workOrderPageHref(workOrderId);
      if (href !== "#") router.push(href);
    },
    [router, workOrderPageHref],
  );

  const loadPageHref = useCallback(
    (loadId: string) => entityPageHref("loads", loadId),
    [entityPageHref],
  );

  const onOpenLoad = useCallback(
    (loadId: string) => {
      const href = loadPageHref(loadId);
      if (href !== "#") router.push(href);
    },
    [router, loadPageHref],
  );

  const invoicePageHref = useCallback(
    (invoiceUuid: string) => entityPageHref("accounting/accounts-receivable/invoices", invoiceUuid),
    [entityPageHref],
  );

  const onOpenInvoice = useCallback(
    (invoiceUuid: string) => {
      const href = invoicePageHref(invoiceUuid);
      if (href !== "#") router.push(href);
    },
    [router, invoicePageHref],
  );

  const brokerPageHref = useCallback(
    (brokerId: string) => entityPageHref("customers/brokers", brokerId),
    [entityPageHref],
  );

  const onOpenBroker = useCallback(
    (brokerId: string) => {
      const href = brokerPageHref(brokerId);
      if (href !== "#") router.push(href);
    },
    [router, brokerPageHref],
  );

  const claimPageHref = useCallback(
    (claimId: string) => entityPageHref("safety/claims", claimId),
    [entityPageHref],
  );

  const onOpenClaim = useCallback(
    (claimId: string) => {
      const href = claimPageHref(claimId);
      if (href !== "#") router.push(href);
    },
    [router, claimPageHref],
  );

  const vendorPageHref = useCallback(
    (vendorId: string) => entityPageHref("customers/vendors", vendorId),
    [entityPageHref],
  );

  const onOpenVendor = useCallback(
    (vendorId: string) => {
      const href = vendorPageHref(vendorId);
      if (href !== "#") router.push(href);
    },
    [router, vendorPageHref],
  );

  return {
    onOpenDriver,
    driverPageHref,
    driverContractPageHref,
    onOpenTruck,
    truckPageHref,
    onOpenTruckPage,
    onOpenTrailer,
    trailerPageHref,
    onOpenLoad,
    loadPageHref,
    onOpenBroker,
    brokerPageHref,
    onOpenClaim,
    claimPageHref,
    onOpenVendor,
    vendorPageHref,
    onOpenWorkOrder,
    workOrderPageHref,
    onOpenDispatcher,
    dispatcherPageHref,
    onOpenCandidate,
    candidatePageHref,
    voiceCallOwnerHref,
    onOpenIssue,
    issuePageHref,
    onOpenDepartment,
    departmentPageHref,
    generalDepartmentPageHref,
    onOpenMaintenance,
    maintenancePageHref,
    onOpenInvoice,
    invoicePageHref,
  };
};
