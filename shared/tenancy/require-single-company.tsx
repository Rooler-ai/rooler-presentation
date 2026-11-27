"use client";

import { useMemo, type ReactNode } from "react";

import type { MeOrgContextResponse } from "@/shared/api/generated/models";
import { useAuthMeCache } from "@/shared/auth/auth-me-cache";
import { getInitials } from "@/shared/lib/format";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";
import { IconBuilding07, IconChevronRight } from "@/shared/ui/icons";

import { companySelection, type CompanySelection } from "./company-selection";
import { useCompanySelection, useSetCompanySelection, useSingleCompanyId } from "./hooks";
import { accessibleCompaniesFromMe } from "./me-companies";

/** A row of the chooser — `MeCompany` fits; a test seed may hold the uuid alone. */
export type CompanyChoiceRow = {
  readonly uuid: string;
  readonly name?: string | null;
  readonly logo_url?: string | null;
};

/** What the guard does on a render: the page, the chooser, or nothing yet. */
export type CompanyChoice = "render" | "choose" | "wait";

/**
 * The guard's decision. One company resolved → the page. Otherwise the
 * chooser — but only once the accessible companies are known: before that
 * (`undefined`, an empty auth-me cache) a one-company org would flash the
 * card for a frame and then drop it, so the guard renders nothing instead.
 * `singleCompanyId` is `useSingleCompanyId()`: a selected id counts even
 * while the companies are unknown, exactly as the hook resolves it.
 */
export const needsCompanyChoice = (
  singleCompanyId: string | null,
  companies: readonly CompanyChoiceRow[] | undefined,
): CompanyChoice => {
  if (singleCompanyId !== null) return "render";
  return companies === undefined ? "wait" : "choose";
};

/**
 * The rows the card offers: every accessible company for `all`, the selected
 * ones (in the accessible list's order) for a list. Same rule as
 * `useSelectedCompanies()` in `entities/user`, which `shared/` cannot import.
 */
export const companyChoiceRows = <T extends CompanyChoiceRow>(
  selection: CompanySelection,
  companies: readonly T[],
): readonly T[] => {
  if (selection.kind === "all") return companies;
  const wanted = new Set(selection.ids.map((id) => id.toLowerCase()));
  return companies.filter((company) => wanted.has(company.uuid.toLowerCase()));
};

/**
 * The card's one explanatory line — why the page is not there yet. Names the
 * selected count when the user narrowed the selection themselves, so the card
 * reads as "narrow it further", not as an error.
 */
export const companyChoiceDescription = (selection: CompanySelection, rowCount: number): string => {
  if (selection.kind === "companies") {
    return `This page is kept per company, and ${rowCount} companies are selected. Pick one to open it for.`;
  }
  return `This page is kept per company. Pick which of your ${rowCount} companies to open it for.`;
};

/**
 * The accessible companies as the chooser's rows, `undefined` until known —
 * the auth-me cache read the way `useSingleCompanyId()` reads it, so the
 * rows offered and the id resolved never come from two different lists.
 */
const useKnownCompanyRows = (): readonly CompanyChoiceRow[] | undefined => {
  const data = useAuthMeCache<Pick<MeOrgContextResponse, "companies">>();
  return useMemo(() => accessibleCompaniesFromMe(data), [data]);
};

const companyLabel = (company: CompanyChoiceRow): string => company.name?.trim() || company.uuid;

const CompanyChoiceCard = ({
  selection,
  rows,
  onPick,
}: {
  selection: CompanySelection;
  rows: readonly CompanyChoiceRow[];
  onPick: (uuid: string) => void;
}) => (
  // The same inline-card footprint as `RequireFeature`'s upgrade screen: the
  // page area stays, the card sits where the page would start.
  <div className="flex flex-1 items-start justify-center p-6">
    <section
      aria-labelledby="require-single-company-title"
      className="flex w-full max-w-[480px] flex-col gap-4 rounded-xl border border-dashed border-line bg-surface-card p-4"
    >
      <div className="flex flex-col items-start gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-surface-tertiary">
          <IconBuilding07 className="size-5 text-label" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 id="require-single-company-title" className="text-base/6 font-semibold text-label">
            Choose a company
          </h2>
          <p className="text-sm/5 text-label-secondary">
            {companyChoiceDescription(selection, rows.length)}
          </p>
        </div>
      </div>

      {rows.length > 0 ? (
        <ul className="flex flex-col gap-1" aria-label="Companies">
          {rows.map((company) => {
            const label = companyLabel(company);
            return (
              <li key={company.uuid}>
                <button
                  type="button"
                  onClick={() => onPick(company.uuid)}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Avatar className="size-8 rounded-lg">
                    {company.logo_url ? <AvatarImage src={company.logo_url} alt="" /> : null}
                    <AvatarFallback className="text-xs font-medium text-label-secondary">
                      {getInitials(label)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-label">
                    {label}
                  </span>
                  <IconChevronRight className="size-4 shrink-0 text-label-tertiary" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm/5 text-label-tertiary">
          None of your companies is in the current selection.
        </p>
      )}

      <p className="text-xs/4 text-label-tertiary">
        Picking one here also narrows the company selection of this page to it.
      </p>
    </section>
  </div>
);

/**
 * Segment guard for a page that is kept per company end to end (company
 * settings singletons, the EDI account) — the
 * `RequirePermissions` / `RequireFeature` counterpart, composed INSIDE them.
 * `useSingleCompanyId()` set (one selected company, or the only company of
 * a one-company org) → the page; several / all → an inline "Choose a
 * company" card instead, whose rows are the companies of the current
 * selection; a click sets `?company=<uuid>` through
 * `useSetCompanySelection()` (a `router.replace` that keeps the page
 * mounted), so the backend's "kept per company … pass company_uuid" 422 is
 * never hit from these routes. A page that lists rows across companies must
 * not get this guard: a write there picks its target with
 * `useTargetCompanyUuid()` / a company field.
 */
export const RequireSingleCompany = ({ children }: { children: ReactNode }) => {
  const singleCompanyId = useSingleCompanyId();
  const selection = useCompanySelection();
  const companies = useKnownCompanyRows();
  const setSelection = useSetCompanySelection();

  const decision = needsCompanyChoice(singleCompanyId, companies);
  // Memoised so the rows keep their identity across the re-renders the
  // selection sync and the auth-me refetches cause.
  const rows = useMemo(
    () => (decision === "choose" ? companyChoiceRows(selection, companies ?? []) : []),
    [decision, selection, companies],
  );

  if (decision === "render") return <>{children}</>;
  if (decision === "wait") return null;
  return (
    <CompanyChoiceCard
      selection={selection}
      rows={rows}
      onPick={(uuid) => setSelection(companySelection([uuid]))}
    />
  );
};
