"use client";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { IconEdit02, IconStar01, IconTrash01 } from "@/shared/ui/icons";
import { SettingRow } from "@/shared/ui/settings-page";

import type { CompanyFactorRead } from "@/shared/api/generated/models";

import {
  formatContractExpiryLabel,
  getContractExpiryUiStatus,
  type ContractExpiryUiStatus,
} from "../lib/contract-expiry-ui";
import { formatCompanyFactorAddressLine } from "../lib/company-factor-form-mappers";
import { FactorImageWell } from "./factor-image-well";

export type CompanyFactorCardProps = {
  factor: CompanyFactorRead;
  /**
   * The one company the page is scoped to (`useSingleCompanyId()`), or `null`
   * under several / all. Decides what "default" means on this card: a factor
   * is default per company, never per organization.
   */
  singleCompanyId: string | null;
  providerDisplayName?: string | null;
  uploadsDisabled: boolean;
  onEdit: (row: CompanyFactorRead) => void;
  onRemove: (row: CompanyFactorRead) => void;
  /** Make this factor the default of the one selected company. */
  onMakeDefault: (row: CompanyFactorRead) => void;
  /** A promotion is in flight — keeps the button from firing twice. */
  isSettingDefault?: boolean;
  onPickLogo: (factorUuid: string) => void;
  onPickStamp: (factorUuid: string) => void;
  /** Ask to remove the uploaded image (the section owns the ConfirmDialog). */
  onRemoveLogo: (row: CompanyFactorRead) => void;
  onRemoveStamp: (row: CompanyFactorRead) => void;
};

/** Grey chip beside the factor's name (the settings pages' chip look). */
const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-[14px] bg-surface-secondary px-2 text-xs leading-[18px] font-medium text-label-secondary">
    {children}
  </span>
);

/** The bordered 32px icon button of the settings cards. */
const iconButtonClass =
  "size-8 shrink-0 rounded-lg border border-line bg-surface p-0 text-label hover:text-primary [&_svg]:size-4";

const CONTRACT_EXPIRY_TONE: Record<ContractExpiryUiStatus, string> = {
  ok: "text-accent-blue",
  soon: "text-accent-orange",
  expired: "text-accent-red",
};

const displayOrDash = (value: string | null | undefined): string => {
  const t = typeof value === "string" ? value.trim() : "";
  return t.length > 0 ? t : "—";
};

const DetailRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex w-full items-center gap-4 text-sm leading-5">
    <dt className="w-[132px] shrink-0 text-label-secondary">{label}</dt>
    <dd className="min-w-0 break-words text-label">{value}</dd>
  </div>
);

/**
 * Which selected companies bill through this factor by default. Empty on an
 * embedded ref (an AR batch's `company_factor`) — the list endpoint resolves it
 * against the request's selection, so the card never guesses from anything else.
 */
const defaultCompanyNames = (row: CompanyFactorRead): string[] =>
  (row.default_for_companies ?? []).map((company) => company.name?.trim() || company.uuid);

/**
 * One factor of the settings page's Factors section — a `SettingRow`: the name
 * with the fee / contract-expiry / default chips, "Make default" and the edit /
 * delete squares on the right, then the provider block with the Stamp and Logo
 * wells under it. A factor carries too much (address parts, two upload wells) for
 * a one-line row, so the row keeps the old card's body as its children; the
 * section body's hairlines replace the card frame.
 */
export const CompanyFactorCard = ({
  factor: row,
  singleCompanyId,
  providerDisplayName = null,
  uploadsDisabled,
  onEdit,
  onRemove,
  onMakeDefault,
  isSettingDefault = false,
  onPickLogo,
  onPickStamp,
  onRemoveLogo,
  onRemoveStamp,
}: CompanyFactorCardProps) => {
  // Logo / stamp / default / edit are all factor updates; Remove is its own right.
  const canUpdate = useCan(PERMISSIONS.COMPANY_FACTOR_UPDATE);
  const canDelete = useCan(PERMISSIONS.COMPANY_FACTOR_DELETE);
  const address = formatCompanyFactorAddressLine(row);
  const contractLabel = formatContractExpiryLabel(row.contract_expiry_date);
  const contractExpiryUi = getContractExpiryUiStatus(row.contract_expiry_date);
  const provider = providerDisplayName ?? row.provider_name ?? null;
  // Under one company the chip is a plain "Default"; mounted under several the
  // card names the companies instead, and "Make default" has no one target.
  const isDefaultHere =
    singleCompanyId !== null &&
    (row.default_for_companies ?? []).some((company) => company.uuid === singleCompanyId);
  const defaultFor = singleCompanyId === null ? defaultCompanyNames(row) : [];

  return (
    <SettingRow
      label={row.name}
      badge={
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          {row.fee ? <Chip>Factoring fee: {row.fee}%</Chip> : null}
          {contractLabel ? (
            <Chip>
              Contract expiry:
              <span className={CONTRACT_EXPIRY_TONE[contractExpiryUi]}>{contractLabel}</span>
            </Chip>
          ) : null}
          {/* New AR batches of that company with no factor named bill through this one. */}
          {isDefaultHere ? (
            <Chip>
              <span className="inline-flex items-center gap-1 text-accent-blue">
                <IconStar01 className="size-3 shrink-0" aria-hidden />
                Default
              </span>
            </Chip>
          ) : defaultFor.length > 0 ? (
            <Chip>
              <span className="inline-flex items-center gap-1">
                <IconStar01 className="size-3 shrink-0 text-accent-blue" aria-hidden />
                Default for: {defaultFor.join(", ")}
              </span>
            </Chip>
          ) : null}
        </span>
      }
      control={
        canUpdate || canDelete ? (
          <>
            {canUpdate && singleCompanyId !== null && !isDefaultHere ? (
              <Button
                type="button"
                variant="outline"
                className="h-8 rounded-[10px] border-line bg-surface px-3 shadow-none"
                disabled={isSettingDefault}
                onClick={() => onMakeDefault(row)}
              >
                Make default
              </Button>
            ) : null}
            {canUpdate ? (
              <Button
                type="button"
                variant="ghost"
                className={iconButtonClass}
                aria-label={`Edit ${row.name}`}
                onClick={() => onEdit(row)}
              >
                <IconEdit02 aria-hidden />
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                type="button"
                variant="ghost"
                className={`${iconButtonClass} hover:text-accent-red`}
                aria-label={`Remove ${row.name}`}
                onClick={() => onRemove(row)}
              >
                <IconTrash01 aria-hidden />
              </Button>
            ) : null}
          </>
        ) : null
      }
    >
      <div className="flex items-start gap-2">
        {/* Fee and contract expiry live in the name's chips. */}
        <dl className="flex min-w-0 flex-1 flex-col gap-1.5">
          {provider ? <p className="text-sm leading-5 font-medium text-label">{provider}</p> : null}
          <DetailRow label="Location" value={address} />
          <DetailRow label="Street 1" value={displayOrDash(row.street1)} />
          <DetailRow label="Street 2" value={displayOrDash(row.street2)} />
          <DetailRow label="City" value={displayOrDash(row.city)} />
          <DetailRow label="State" value={displayOrDash(row.state)} />
          <DetailRow label="ZIP" value={displayOrDash(row.zip)} />
          <DetailRow label="Provider" value={displayOrDash(provider)} />
        </dl>
        <FactorImageWell
          label="Stamp"
          url={row.stamp_url}
          factorName={row.name}
          disabled={uploadsDisabled}
          onPick={canUpdate ? () => onPickStamp(row.uuid) : undefined}
          onRemove={canUpdate ? () => onRemoveStamp(row) : undefined}
        />
        <FactorImageWell
          label="Logo"
          url={row.logo_url}
          factorName={row.name}
          disabled={uploadsDisabled}
          onPick={canUpdate ? () => onPickLogo(row.uuid) : undefined}
          onRemove={canUpdate ? () => onRemoveLogo(row) : undefined}
        />
      </div>
    </SettingRow>
  );
};
