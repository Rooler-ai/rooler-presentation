"use client";

import { useEffect } from "react";

import {
  needsCompanyChoice,
  RequireSingleCompany,
  useKnownAccessibleCompanies,
  useSingleCompanyId,
} from "@/shared/tenancy";
import { useScopedRouter } from "@/shared/ui";

import { useEdiStatusQuery } from "../../hooks/use-edi-status-query";
import { EdiLoadingSkeleton } from "./edi-loading-skeleton";
import { EdiNotConfigured } from "./edi-not-configured";
import { EdiSetupRequestForm } from "./edi-setup-request-form";
import { EdiSetupStatusLadder } from "./edi-setup-status-ladder";

/**
 * The account landing of ONE company — `GET /edi/status` is kept per company.
 * Branches into the three states; redirects into the tabbed workspace once
 * an account exists rather than duplicating its tab strip here.
 */
function EdiAccountLanding() {
  const router = useScopedRouter();
  const { data: status, isLoading, isError } = useEdiStatusQuery();

  useEffect(() => {
    if (status?.has_account) router.replace("/edi/tenders");
  }, [status?.has_account, router]);

  if (isLoading) {
    return <EdiLoadingSkeleton />;
  }

  if (isError || !status) {
    return (
      <p className="mx-auto max-w-md py-24 text-center text-sm text-label-secondary">
        Couldn&apos;t load EDI status. Refresh to try again.
      </p>
    );
  }

  if (!status.orderful_configured) {
    return (
      <div className="py-24">
        <EdiNotConfigured />
      </div>
    );
  }

  if (status.has_account) {
    // Redirecting — render nothing to avoid a flash of the form.
    return null;
  }

  return (
    <div className="py-12">
      {status.open_request ? (
        <EdiSetupStatusLadder request={status.open_request} />
      ) : (
        /* The dialog constrains the form itself; standalone it needs a cap, or
           the two-column body spans the whole monitor. */
        <div className="mx-auto w-[880px] max-w-full rounded-3xl border border-line">
          <EdiSetupRequestForm />
        </div>
      )}
    </div>
  );
}

/**
 * `/edi` — the sidebar's entry point. Under one company it is that company's
 * account landing (request form / onboarding ladder / redirect into the
 * workspace), behind `RequireSingleCompany`. Under several companies there is
 * no one account to land on, while the workspace lists span the selection —
 * so it goes straight to `/edi/tenders` instead of asking for a company
 * (the sidebar entry carries no "pick one company" hint any more).
 */
export function EdiLanding() {
  const router = useScopedRouter();
  const choice = needsCompanyChoice(useSingleCompanyId(), useKnownAccessibleCompanies());

  useEffect(() => {
    if (choice === "choose") router.replace("/edi/tenders");
  }, [choice, router]);

  // Redirecting — the guard's chooser card would flash for a frame.
  if (choice === "choose") return null;

  return (
    <RequireSingleCompany>
      <EdiAccountLanding />
    </RequireSingleCompany>
  );
}
