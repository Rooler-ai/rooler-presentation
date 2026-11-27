"use client";

import { useState } from "react";

import {
  PARTY_ROLES,
  StakeholdersCard as SafetyStakeholdersCard,
  isLegalHoldConflict,
  partyRoleTone,
  type StakeholderRow,
  type StakeholderSave,
} from "@/entities/safety";
import type { LegalHoldRead, MatterRead, PartyRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { DriverPageLink } from "@/shared/ui";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import {
  useAddPartyMutation,
  useDeletePartyMutation,
  useEditPartyMutation,
} from "../hooks/use-incident-file-mutations";
import { formatShortDate } from "../lib/incident-file-display";

const partyName = (party: PartyRead) => party.name || party.organization || party.role_label;

interface StakeholdersCardProps {
  fileUuid: string;
  parties: PartyRead[];
  matters: MatterRead[];
  /** The file's hold: while it is on, Remove is inert and says why. */
  hold?: LegalHoldRead;
  /** claim:update — add, correct and remove. */
  canUpdate: boolean;
}

/**
 * "Stakeholders · n" with "Add a person" (whole file or one claim), edit and
 * remove — a thin adapter over the Safety entity's card: it maps the file's
 * parties onto rows, wires the file party endpoints in, and pins a legal-hold
 * refusal to the row it kept.
 */
export function StakeholdersCard({
  fileUuid,
  parties,
  matters,
  hold,
  canUpdate,
}: StakeholdersCardProps) {
  const [heldParty, setHeldParty] = useState<{ uuid: string; message: string } | null>(null);
  const add = useAddPartyMutation(fileUuid);
  const edit = useEditPartyMutation(fileUuid);
  const remove = useDeletePartyMutation(fileUuid);

  // A refusal pinned while the hold was on is stale once it is off or released.
  const holdState = hold?.state;
  const [seenHoldState, setSeenHoldState] = useState(holdState);
  if (seenHoldState !== holdState) {
    setSeenHoldState(holdState);
    if (holdState !== "on") setHeldParty(null);
  }

  const holdSince = hold?.state === "on" ? formatShortDate(hold.since) : null;
  const removeBlockedReason =
    hold?.state === "on"
      ? holdSince
        ? `Under the legal hold since ${holdSince}`
        : "Under the legal hold"
      : null;

  const rows: StakeholderRow[] = parties.map((party, index) => {
    const base = {
      name: partyName(party),
      roleLabel: party.role_label,
      tone: partyRoleTone(party.role),
      sub: [party.line, party.claim_number].filter(Boolean).join(" · "),
    };
    // The file's driver / owner: shown from the file, never edited or removed here.
    if (party.derived || !party.uuid) {
      return {
        ...base,
        key: `derived-${party.role}-${party.person_uuid ?? index}`,
        nameLink:
          party.role === "driver" && party.person_uuid ? (
            <DriverPageLink driverUuid={party.person_uuid} name={base.name} />
          ) : undefined,
      };
    }
    const partyUuid = party.uuid;
    return {
      ...base,
      uuid: partyUuid,
      alert: heldParty && heldParty.uuid === partyUuid ? heldParty.message : null,
      removeNote:
        party.role === "attorney" ? "Removing an attorney doesn't release the legal hold." : null,
      removeBlockedReason,
      defaults: {
        role: party.role,
        name: party.name ?? "",
        organization: party.organization ?? "",
        phoneOrEmail: party.phone_or_email ?? "",
        reference: party.reference ?? "",
        representsPartyUuid: party.represents_party_uuid ?? null,
        claimUuid: party.claim_uuid ?? null,
      },
    };
  });

  // The backend's `claim_uuid` takes the file's claims only (not its disputes).
  const forOptions = matters
    .filter((matter) => matter.kind === "claim")
    .map((matter) => ({
      value: matter.uuid,
      label: [matter.number, matter.title ?? matter.kind_label].filter(Boolean).join(" · "),
    }));
  // Only added people can be acted for: the derived driver / owner have no party uuid.
  const actsForOptions = parties.flatMap((party) =>
    party.uuid && !party.derived
      ? [{ value: party.uuid, label: `${partyName(party)} · ${party.role_label}` }]
      : [],
  );

  const handleSave = async (
    values: StakeholderSave,
    partyUuid: string | null,
    form: { close: () => void; fail: (message: string) => void },
  ) => {
    const common = {
      role: values.role,
      name: values.name,
      organization: values.organization,
      phone_or_email: values.phoneOrEmail,
      reference: values.reference,
      represents_party_uuid: values.representsPartyUuid,
    };
    try {
      const saved = partyUuid
        ? await edit.mutateAsync({ partyUuid, body: common })
        : await add.mutateAsync({ ...common, claim_uuid: values.claimUuid });
      showSuccessToast(saved.toast);
      form.close();
    } catch (caught) {
      form.fail(getErrorMessage(caught));
    }
  };

  const handleRemove = async (partyUuid: string, dialog: { close: () => void }) => {
    const party = parties.find((p) => p.uuid === partyUuid);
    try {
      await remove.mutateAsync(partyUuid);
      showSuccessToast(`Removed ${party ? partyName(party) : "the stakeholder"}.`);
      setHeldParty(null);
    } catch (error) {
      if (isLegalHoldConflict(error)) {
        // The hold keeps the row: say so on it instead of a passing toast.
        setHeldParty({ uuid: partyUuid, message: getErrorMessage(error) });
      } else {
        showApiErrorToast(error, "Couldn't remove the stakeholder.");
      }
    } finally {
      dialog.close();
    }
  };

  return (
    <SafetyStakeholdersCard
      title={`Stakeholders · ${parties.length}`}
      titleId="stakeholders-title"
      renderCard={(children) => (
        <section
          aria-labelledby="stakeholders-title"
          className="flex flex-col bg-surface px-4 pt-3 pb-4 text-[13px]/5"
        >
          {children}
        </section>
      )}
      rows={rows}
      canUpdate={canUpdate}
      roleOptions={PARTY_ROLES}
      withReference
      actsForOptions={actsForOptions}
      forOptions={forOptions}
      onSave={handleSave}
      savePending={add.isPending || edit.isPending}
      onRemove={handleRemove}
      removePending={remove.isPending}
    />
  );
}
