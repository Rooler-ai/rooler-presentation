"use client";

import { toast } from "sonner";
import { CircleCheckIcon, CircleAlert, Info, TriangleAlert } from "lucide-react";

import type { MeOrgContextResponse } from "@/shared/api/generated/models";
import { queryClient } from "@/shared/api/query-client";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";
import { openUpgradePrompt, upgradeReasonOf } from "@/shared/feature-access/upgrade-prompt-store";
import {
  GENERIC_ERROR_MESSAGE,
  getApiErrorMessage,
  getCompanySelectionError,
  getPlanGateError,
  type CompanySelectionError,
} from "@/shared/lib/errors";
import { isKeptRecordConflict } from "@/shared/lib/kept-record";
import { breadcrumb, httpStatusOf, rateLimited } from "@/shared/lib/monitoring";
// Deep imports: `@/shared/tenancy`'s URL sync imports this file for its warning toast.
import { hasCompanyPicker, openCompanyPicker } from "@/shared/tenancy/company-picker-registry";
import { readScopeFromLocation } from "@/shared/tenancy/read-scope-from-location";
import {
  replaceCompanySelection,
  selectionWithoutCompany,
} from "@/shared/tenancy/replace-company-selection";
import { COMPANY_IDS_HEADER, scopeHeader } from "@/shared/tenancy/scope-header";

export function showSuccessToast(message: string) {
  toast.custom(() => (
    <div className="rounded-md border border-emerald-500/50 px-4 py-3 text-emerald-600 bg-background shadow-lg">
      <p className="text-sm">
        <CircleCheckIcon
          className="me-3 -mt-0.5 inline-flex opacity-60"
          size={16}
          aria-hidden="true"
        />
        {message}
      </p>
    </div>
  ));
}

export interface ErrorToastOptions {
  /** One text button after the message; pressing it dismisses the toast first. */
  action?: { label: string; onClick: () => void };
  /** Sonner toast id — the same id updates the toast instead of stacking a second one. */
  id?: string;
}

export function showErrorToast(message: string, { action, id }: ErrorToastOptions = {}) {
  toast.custom(
    (toastId) => (
      <div className="rounded-md border border-red-500/50 px-4 py-3 text-red-600 bg-background shadow-lg">
        <p className="text-sm">
          <CircleAlert
            className="me-3 -mt-0.5 inline-flex opacity-60"
            size={16}
            aria-hidden="true"
          />
          {message}
          {action ? (
            <button
              type="button"
              className="ms-3 font-medium underline underline-offset-2 hover:opacity-80"
              onClick={() => {
                toast.dismiss(toastId);
                action.onClick();
              }}
            >
              {action.label}
            </button>
          ) : null}
        </p>
      </div>
    ),
    id ? { id } : undefined,
  );
}

/**
 * Something went through but deserves a second look — a created record whose
 * numbers disagree with the document it was read from. Not a failure, so it is
 * neither red nor a breadcrumb.
 */
export function showWarningToast(message: string) {
  toast.custom(() => (
    <div className="rounded-md border border-amber-500/50 px-4 py-3 text-amber-600 bg-background shadow-lg">
      <p className="text-sm">
        <TriangleAlert
          className="me-3 -mt-0.5 inline-flex opacity-60"
          size={16}
          aria-hidden="true"
        />
        {message}
      </p>
    </div>
  ));
}

// ---------------------------------------------------------------------------
// Company selection (ADR 0007)
// ---------------------------------------------------------------------------

/** Case-insensitive lookup over an axios headers bag (plain object or `AxiosHeaders`). */
const headerValue = (headers: unknown, name: string): string | undefined => {
  if (!headers || typeof headers !== "object") return undefined;
  const bag = headers as Record<string, unknown> & { get?: (key: string) => unknown };
  const value =
    typeof bag.get === "function"
      ? bag.get(name)
      : (bag[name] ?? bag[name.toLowerCase()] ?? bag[name.toUpperCase()]);
  return typeof value === "string" ? value : undefined;
};

/** The `X-Company-IDs` the failed request carried (the interceptor records it on the config). */
const sentScopeOf = (error: unknown): string | undefined => {
  const e = error as { config?: { headers?: unknown }; originalError?: unknown } | null;
  if (!e || typeof e !== "object") return undefined;
  const own = headerValue(e.config?.headers, COMPANY_IDS_HEADER);
  return own ?? (e.originalError ? sentScopeOf(e.originalError) : undefined);
};

/**
 * A selection error whose request was sent under another scope than the URL
 * now holds is stale: the user already moved on (picked one company, dropped
 * the lost one), and what it says is about a selection that no longer
 * exists. Only a request that carried the header can be judged — one the
 * interceptor sent bare (a global route) is never stale.
 */
const isStaleScopeResponse = (error: unknown): boolean => {
  const sent = sentScopeOf(error);
  const scope = readScopeFromLocation();
  if (sent === undefined || !scope?.orgSegment) return false;
  return sent !== scopeHeader(scope.selection)[COMPANY_IDS_HEADER];
};

/**
 * Was the uuid one of the ids the request's `X-Company-IDs` carried? Only
 * then is a 403 naming it about the SELECTION. The same sentence answers a
 * uuid the user picked in a body (`PUT /core/members/{uuid}/companies`, a
 * `company_uuid` on create) — a validation refusal, not a lost company, so it
 * must not drop anything from `?company=`. Under `all` the header is the
 * literal `all`: a selected id can never be named there (resolved server-side).
 */
const sentScopeNames = (error: unknown, companyUuid: string): boolean => {
  const sent = sentScopeOf(error);
  if (!sent) return false;
  return sent.split(",").some((id) => id.trim().toLowerCase() === companyUuid);
};

const companyNameOf = (uuid: string): string | null => {
  const me = queryClient.getQueryData<Pick<MeOrgContextResponse, "companies">>(AUTH_ME_QUERY_KEY);
  const rows: unknown = me?.companies;
  if (!Array.isArray(rows)) return null;
  const row = rows.find(
    (company: { uuid?: unknown }) =>
      typeof company?.uuid === "string" && company.uuid.toLowerCase() === uuid,
  ) as { name?: unknown } | undefined;
  return typeof row?.name === "string" && row.name.trim() ? row.name : null;
};

const needsOneCompanyMessage = ({
  selectedCount,
  what,
}: Extract<CompanySelectionError, { kind: "needs-one-company" }>): string => {
  if (what) return `${what} is kept per company — choose one company to continue.`;
  if (selectedCount === 0) return "Select a company first.";
  return "This action needs exactly one company — choose one to continue.";
};

/**
 * The company lost (403 naming a uuid): tell the user once per company, take
 * it out of `?company=` so the next request does not fail the same way (the
 * param removed = all accessible companies), and refetch the context — its
 * `companies[]` is what the URL sync and every picker read. Under `all` (no
 * param) nothing is navigated: `all` is resolved server-side, so the 403
 * cannot name a selected id. Deduped per uuid: an access revocation fails
 * every in-flight query of the page at once.
 */
const handleCompanyForbidden = (uuid: string): void => {
  const name = companyNameOf(uuid);
  showErrorToast(`You no longer have access to ${name ?? uuid}`, {
    id: `company-forbidden:${uuid}`,
  });
  if (rateLimited(`company-forbidden:${uuid}`, 1)) return;
  const scope = readScopeFromLocation();
  if (scope?.selection.kind === "companies") {
    replaceCompanySelection(selectionWithoutCompany(scope.selection, uuid));
  }
  void queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
};

/** A response sent under a scope the URL no longer holds: answered by silence, with a trail. */
const dropStaleResponse = (error: unknown, kind: CompanySelectionError["kind"]): true => {
  breadcrumb("ui.toast", "stale company selection response dropped", {
    status: httpStatusOf(error),
    kind,
    sent: sentScopeOf(error),
  });
  return true;
};

/**
 * The toast for a selection error, or `false` when the error is not one (or
 * is a stale one, already answered by silence). Create forms and singleton
 * pages still render the picker / `RequireSingleCompany` up front — this is
 * the safety net every `showApiErrorToast` site gets for free.
 */
const showSelectionErrorToast = (error: unknown, message: string): boolean => {
  const selection = getCompanySelectionError(error);
  if (!selection) return false;
  const status = httpStatusOf(error);

  if (selection.kind === "header-misuse") {
    // A frontend bug (both headers, a non-uuid): shown here; the axios
    // interceptor already reported it as one issue (`reportCompanyHeaderMisuse`).
    breadcrumb("ui.toast", "company header misuse", { status }, "error");
    showErrorToast(message);
    return true;
  }

  if (selection.kind === "company-forbidden") {
    // A 403 naming a uuid is about the selection only when the request's own
    // scope header carried that uuid; otherwise it is the backend sentence,
    // plainly, through the generic path — and never "stale" either.
    if (selection.companyUuid === null || !sentScopeNames(error, selection.companyUuid)) {
      return false;
    }
    if (isStaleScopeResponse(error)) return dropStaleResponse(error, selection.kind);
    breadcrumb("ui.toast", "company access lost", { status }, "warning");
    handleCompanyForbidden(selection.companyUuid);
    return true;
  }

  // `needs-one-company`
  if (isStaleScopeResponse(error)) return dropStaleResponse(error, selection.kind);
  breadcrumb("ui.toast", "company selection", { status, selected: selection.selectedCount });
  showErrorToast(needsOneCompanyMessage(selection), {
    action: hasCompanyPicker()
      ? { label: "Choose company", onClick: () => void openCompanyPicker() }
      : undefined,
  });
  return true;
};

/**
 * News, not an outcome of something the person just did — e.g. a scheduled agent
 * reported back. Neutral colours; an optional second line.
 */
export function showInfoToast(message: string, description?: string) {
  toast.custom(() => (
    <div className="rounded-md border border-line bg-surface px-4 py-3 text-label shadow-lg">
      <p className="text-sm font-medium">
        <Info className="me-3 -mt-0.5 inline-flex opacity-60" size={16} aria-hidden="true" />
        {message}
      </p>
      {description && (
        <p className="mt-1 line-clamp-2 ps-7 text-xs text-label-secondary">{description}</p>
      )}
    </div>
  ));
}

/**
 * The error toast for a caught request failure: text via `getApiErrorMessage`
 * plus a `ui.toast` breadcrumb, so the next Sentry event shows what the user
 * was told. Deliberately no capture — the axios interceptor and the
 * Query/Mutation caches have already reported the exception, and a toast was
 * the terminal sink for ~480 error paths with no trace at all (F019, F105).
 */
export function showApiErrorToast(error: unknown, fallback: string = GENERIC_ERROR_MESSAGE) {
  /* A plan gate (402, ADR 0005 §8) is not an error to read — it is something
     the customer can act on, so it opens the upgrade prompt instead of a toast.
     Mapped here, once, rather than at every call site. */
  const planGate = getPlanGateError(error);
  if (planGate) {
    breadcrumb("ui.toast", "plan gate", { status: 402, code: planGate.code });
    openUpgradePrompt(upgradeReasonOf(planGate));
    return;
  }
  const message = getApiErrorMessage(error, fallback);
  /* A company selection refusal (ADR 0007) is something the user can act on
     too: choose one company, or drop the one they lost. Mapped here, once —
     a call site never regexes the sentence. */
  if (showSelectionErrorToast(error, message)) return;
  breadcrumb("ui.toast", message, { status: httpStatusOf(error) }, "error");
  showErrorToast(message);
}

/**
 * A delete failed. A record kept on purpose — the legal-hold 409, or a stored
 * file still inside its retention period (409 "This document is kept until …
 * It can't be deleted before then.") — isn't a failure to fix: the server's
 * sentence says why and until when, so it's shown as information, as sent.
 * Anything else goes through `showApiErrorToast`.
 */
export function showDeleteErrorToast(error: unknown, fallback: string = GENERIC_ERROR_MESSAGE) {
  if (isKeptRecordConflict(error)) {
    const message = getApiErrorMessage(error, fallback);
    breadcrumb("ui.toast", message, { status: httpStatusOf(error) });
    showInfoToast(message);
    return;
  }
  showApiErrorToast(error, fallback);
}
