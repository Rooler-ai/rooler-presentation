"use client";

/**
 * The composer's company pill — next to the model pill, on every thread: which
 * companies the assistant reads and which conversations the history lists
 * (`useDeepAgentScope`). "All companies", one, or several — a company row ticks
 * on and off and the menu stays open; "All companies" closes it. Starts as the
 * page's selection and never touches `?company=`: choosing what the chat looks at
 * must not narrow the page (the `useTargetCompanyUuid` rule). Not drawn in a
 * one-company organization — there is nothing to pick.
 */
import {
  ALL_COMPANIES,
  useKnownAccessibleCompanies,
  type CompanyChoiceRow,
} from "@/shared/tenancy";
import { useDeepAgentScope } from "@/features/deep-agent";
import { CompanyAvatar } from "@/shared/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconBuilding07, IconCheck, IconChevronDown } from "@/shared/ui/icons";

import { chatScopeLabel, selectedIds, toggleChatCompany } from "../lib/chat-scope-pick";

const companyLabel = (company: CompanyChoiceRow) => company.name?.trim() || company.uuid;

/** The 16px check slot on the right of a row — the same width when empty, so names line up. */
function Tick({ on }: { on: boolean }) {
  return on ? (
    <IconCheck className="size-4 shrink-0 text-primary" />
  ) : (
    <span className="size-4 shrink-0" />
  );
}

export function ChatScopePill() {
  const scope = useDeepAgentScope();
  // `MeCompany` rows — typed as chooser rows so the name and logo render.
  const companies: readonly CompanyChoiceRow[] | undefined = useKnownAccessibleCompanies();
  if (!companies || companies.length < 2) return null;

  const { selection } = scope;
  const ticked = selectedIds(selection, companies);
  const label = chatScopeLabel(selection, companies);
  const single =
    selection.kind === "companies" && selection.ids.length === 1
      ? companies.find((company) => ticked.has(company.uuid.toLowerCase()))
      : undefined;
  const title = scope.isManual
    ? `The chat reads ${label}; the page shows ${chatScopeLabel(scope.pageSelection, companies)}`
    : `The chat reads ${label}`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={title}
          aria-label={`Companies: ${label}`}
          className="flex h-9 max-w-48 shrink-0 items-center gap-1.5 rounded-full bg-surface-tertiary pr-3 pl-2 text-sm/5 font-medium text-label-secondary outline-none transition-colors hover:bg-surface-secondary hover:text-label focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-surface-secondary data-[state=open]:text-label"
        >
          {single ? (
            <CompanyAvatar company={single} />
          ) : (
            <IconBuilding07 className="size-5 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">{label}</span>
          <IconChevronDown className="size-5 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        className="min-w-56 rounded-2xl border-line bg-surface p-1 shadow-composer"
      >
        <DropdownMenuItem
          onSelect={() => scope.setSelection(ALL_COMPANIES)}
          className="gap-3 rounded-xl px-3 py-2"
        >
          <span className="flex size-5 shrink-0 items-center justify-center rounded-md border border-line text-label-secondary">
            <IconBuilding07 className="size-3.5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm/5 font-medium text-label">
            All companies
          </span>
          <Tick on={selection.kind === "all"} />
        </DropdownMenuItem>
        <DropdownMenuSeparator className="mx-2" />
        {companies.map((company) => (
          <DropdownMenuItem
            key={company.uuid}
            onSelect={(event) => {
              // Several picks in one opening — the menu stays up while rows tick.
              event.preventDefault();
              scope.setSelection(toggleChatCompany(selection, company.uuid, companies));
            }}
            className="gap-3 rounded-xl px-3 py-2"
          >
            <CompanyAvatar company={company} />
            <span className="min-w-0 flex-1 truncate text-sm/5 font-medium text-label">
              {companyLabel(company)}
            </span>
            <Tick on={ticked.has(company.uuid.toLowerCase())} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
