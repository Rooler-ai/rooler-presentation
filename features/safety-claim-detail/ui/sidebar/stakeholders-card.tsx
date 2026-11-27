"use client";

import { useEffect, useId, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import {
  PARTY_ROLE_HINTS,
  stakeholderPartySchema,
  type StakeholderFormValues,
} from "@/entities/safety";
import {
  claimsAddClaimParty,
  claimsDeleteClaimParty,
  claimsEditClaimParty,
} from "@/shared/api/generated/claims/claims";
import type {
  AppSafetyClaimsSchemasDetailsPartyCreate as PartyCreate,
  ClaimDetailRead,
  ClaimPartyRead,
  ClaimUpdate,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  DetailSideCard,
  EditEntityField,
  EditSelectField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showInfoToast,
  showSuccessToast,
  TruncatedText,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { IconEdit02, IconPlus, IconTrash01, IconUser02 } from "@/shared/ui/icons";

import { useClaimMutation, usePatchClaim } from "../../hooks/use-claim-mutation";
import { PARTY_ROLE_OPTIONS, partyRoleLabel } from "../../lib/claim-labels";
import { reportDeleteError, reportWriteError } from "../../lib/write-errors";
import { FormErrors, RailHeaderButton, railBoxClass } from "../primitives";
import { splitIncidentMoment, unitsToOffer } from "./claim-units";
import { DriverUnitsHint, driverUnitsSentence, useDriverUnits } from "./driver-units";

const HOLD_NOTICE =
  "An attorney turns the legal hold on: nothing about this claim can be deleted until the hold is released.";

const ROLE_ORDER = ["driver", "claimant", "file_owner", "adjuster"];
const roleRank = (role: string) => {
  const i = ROLE_ORDER.indexOf(role);
  return i < 0 ? ROLE_ORDER.length : i;
};

const ROLE_SELECT = PARTY_ROLE_OPTIONS.map((value) => ({ value, label: partyRoleLabel(value) }));

/** One row of the card: a party or a person the claim names itself. */
interface PersonRow {
  key: string;
  name: string;
  role: string;
  /** Set on parties: ✎ opens the person dialog, 🗑 removes them. */
  party?: ClaimPartyRead;
  /** The claim's own driver / owner (S17.8): ✎ names someone else in that role. */
  seeded?: SeededRole;
  /** The claim owner can't be removed until someone else is named. */
  isOwner?: boolean;
}

type SeededRole = "driver" | "owner";

const OWNER_REMOVE_BLOCKED = "Name another owner first.";

/**
 * Room under the last row for the fixed buttons in the page's bottom-right
 * corner (the rail scrolls to the window's bottom): the AI chat launcher
 * (`bottom-6`, 44px — 68px up) everywhere, and on a dev build the React Query
 * devtools button above it (`bottom-20`, ~48px — up to ~128px), which is what
 * still covered the owner's ✎ on localhost behind 80px.
 */
const FLOATING_CLEARANCE = process.env.NODE_ENV === "development" ? "pb-36" : "pb-20";

/** "the cargo policy", "the auto liability policy" — the claim's own coverage, for the adjuster hint. */
const COVERAGE_POLICY_NAMES: Record<string, string> = {
  cargo: "cargo policy",
  auto_liability: "auto liability policy",
  physical_damage: "physical damage policy",
  workers_comp: "workers’ comp policy",
  occupational_accident: "occupational accident policy",
};

/**
 * The adjuster hint names the claim's own coverage (its policy, else its
 * kind), not always the cargo policy's.
 */
export const adjusterHint = (claim: ClaimDetailRead): string => {
  const kind =
    claim.insurance?.policy?.kind ??
    (claim.claim_type === "driver_injury" ? claim.insurance?.coverage : claim.claim_type) ??
    null;
  const policy = kind ? COVERAGE_POLICY_NAMES[kind] : undefined;
  return policy
    ? `An adjuster means the claim is with an insurer: the ${policy}’s deductible and notice rules apply.`
    : "An adjuster means the claim is with an insurer: that policy’s deductible and notice rules apply.";
};

/**
 * The rail's Stakeholders card (Figma 5843:89873): the claim's driver, its
 * claimant and owner, then every party added — each a grey box with a person
 * glyph, the name and the role, and ✎ / 🗑 on the parties. + and ✎ open the
 * person dialog; 🗑 asks first.
 */
/** Another panel's ask to open Add a person: `n` bumps per ask, `role` preselects one. */
export interface AddPersonRequest {
  n: number;
  role?: string;
}

export function StakeholdersCard({
  claim,
  addPersonRequest,
}: {
  claim: ClaimDetailRead;
  /** From another panel (Add activity, Main's "Add the claimant"): opens Add a person. */
  addPersonRequest?: AddPersonRequest;
}) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const parties = [...(claim.parties ?? [])].sort((a, b) => roleRank(a.role) - roleRank(b.role));
  const hasRole = (role: string) => parties.some((p) => p.role === role);
  // The person dialog: `party` null = adding. A new key per open remounts it with
  // that person's values; `party` stays put while it fades out.
  const [dialog, setDialog] = useState<{
    open: boolean;
    party: ClaimPartyRead | null;
    role?: string;
    key: number;
  }>({ open: false, party: null, key: 0 });
  const openDialog = (party: ClaimPartyRead | null) =>
    setDialog((state) => ({ open: true, party, key: state.key + 1 }));
  useEffect(() => {
    if (addPersonRequest && addPersonRequest.n > 0)
      setDialog((state) => ({
        open: true,
        party: null,
        role: addPersonRequest.role,
        key: state.key + 1,
      }));
  }, [addPersonRequest]);
  const [removing, setRemoving] = useState<ClaimPartyRead | null>(null);
  const [seeded, setSeeded] = useState<{ open: boolean; role: SeededRole; key: number }>({
    open: false,
    role: "driver",
    key: 0,
  });
  const openSeeded = (role: SeededRole) =>
    setSeeded((state) => ({ open: true, role, key: state.key + 1 }));

  const remove = useClaimMutation(claim.uuid, (partyUuid: string) =>
    claimsDeleteClaimParty(claim.uuid, partyUuid),
  );

  const ownerUuid = claim.owner?.uuid ?? null;
  const ownerIsParty = Boolean(ownerUuid && parties.some((p) => p.user_uuid === ownerUuid));
  const rows: PersonRow[] = [];
  if (claim.first_driver && !hasRole("driver"))
    rows.push({
      key: "driver",
      name: claim.first_driver.full_name,
      role: "Driver",
      seeded: "driver",
    });
  if (claim.owed_to_org_contact && !hasRole("claimant"))
    rows.push({ key: "claimant", name: claim.owed_to_org_contact.name, role: "Claimant" });
  if (claim.owner && !ownerIsParty)
    rows.push({
      key: "owner",
      name: claim.owner.full_name,
      role: "Claim owner",
      seeded: "owner",
      isOwner: true,
    });
  rows.push(
    ...parties.map((party) => {
      const isOwner = Boolean(ownerUuid && party.user_uuid === ownerUuid);
      return {
        key: party.uuid,
        name: party.name || party.organization || "—",
        role: party.role === "owner" || isOwner ? "Claim owner" : partyRoleLabel(party.role),
        party,
        isOwner,
      };
    }),
  );

  return (
    <DetailSideCard
      title="Stakeholders"
      divider={false}
      // The page's floating buttons sit over the rail's bottom-right corner:
      // the last row's ✎ / 🗑 must clear them.
      className={cn("flex-1", FLOATING_CLEARANCE)}
      action={
        canUpdate ? (
          <RailHeaderButton icon={IconPlus} label="Add a person" onClick={() => openDialog(null)} />
        ) : null
      }
    >
      {rows.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li
              key={row.key}
              className={cn(railBoxClass, "flex items-center justify-between gap-3 py-2 pr-3 pl-2")}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface">
                  <IconUser02 className="size-4 text-label" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <TruncatedText className="text-sm/5 font-semibold text-label">
                    {row.name}
                  </TruncatedText>
                  <span className="truncate text-xs/4 font-medium text-label-tertiary">
                    {row.role}
                  </span>
                </span>
              </div>
              {canUpdate && (row.party || row.seeded) ? (
                <div className="flex shrink-0 items-center gap-3">
                  <RowIconButton
                    icon={IconEdit02}
                    label={`Edit ${row.name}`}
                    onClick={() => (row.party ? openDialog(row.party) : openSeeded(row.seeded!))}
                  />
                  {row.isOwner ? (
                    <RowIconButton
                      icon={IconTrash01}
                      label={`Remove ${row.name}`}
                      onClick={() => showInfoToast(OWNER_REMOVE_BLOCKED)}
                      danger
                    />
                  ) : row.party ? (
                    <RowIconButton
                      icon={IconTrash01}
                      label={`Remove ${row.name}`}
                      onClick={() => setRemoving(row.party!)}
                      danger
                    />
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm/5 font-medium text-label-tertiary">No one added yet.</p>
      )}

      <PersonDialog
        key={dialog.key}
        claim={claim}
        party={dialog.party}
        initialRole={dialog.party ? undefined : dialog.role}
        open={dialog.open}
        onOpenChange={(open) => setDialog((state) => ({ ...state, open }))}
        onChooseDriver={() => {
          setDialog((state) => ({ ...state, open: false }));
          openSeeded("driver");
        }}
      />
      <SeededPersonDialog
        key={`seeded-${seeded.key}`}
        claim={claim}
        role={seeded.role}
        open={seeded.open}
        onOpenChange={(open) => setSeeded((state) => ({ ...state, open }))}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Remove this person?"
        description={removing ? removing.name || removing.organization || undefined : undefined}
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={remove.isPending}
        onConfirm={() => {
          if (!removing) return;
          remove.mutate(removing.uuid, {
            onSuccess: () => setRemoving(null),
            onError: (error) => {
              setRemoving(null);
              reportDeleteError(error, "Couldn't remove the person");
            },
          });
        }}
      />
    </DetailSideCard>
  );
}

/** A stakeholder box's 16px ✎ / 🗑 (Figma 5847:89975). */
function RowIconButton({
  icon: Icon,
  label,
  onClick,
  danger = false,
}: {
  icon: typeof IconEdit02;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex size-5 cursor-pointer items-center justify-center rounded text-label outline-none focus-visible:ring-2 focus-visible:ring-ring",
        danger ? "hover:text-accent-red" : "hover:text-primary",
      )}
    >
      <Icon className="size-4" />
    </button>
  );
}

const emptyValues = (
  party: ClaimPartyRead | null,
  initialRole?: string,
): StakeholderFormValues => ({
  role: party?.role ?? initialRole ?? "",
  name: party?.name ?? "",
  organization: party?.organization ?? "",
  phoneOrEmail: party?.phone_or_email ?? "",
  // The claim's form has no Reference / Acts for / For: the schema still holds them.
  reference: party?.reference ?? "",
  representsPartyUuid: "",
  claimUuid: "",
});

/** Add or correct a person on the claim (`POST` / `PATCH …/parties`). */
function PersonDialog({
  claim,
  party,
  initialRole,
  open,
  onOpenChange,
  onChooseDriver,
}: {
  claim: ClaimDetailRead;
  /** null = a new person. */
  party: ClaimPartyRead | null;
  /** A new person's role, already picked ("claimant" from Main's "Add the claimant"). */
  initialRole?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "Driver" picked as the role: the claim's own driver is named in the driver dialog. */
  onChooseDriver: () => void;
}) {
  const formId = useId();
  const [error, setError] = useState<string | null>(null);
  const save = useClaimMutation(
    claim.uuid,
    ({ partyUuid, body }: { partyUuid: string | null; body: PartyCreate }) =>
      partyUuid
        ? claimsEditClaimParty(claim.uuid, partyUuid, body)
        : claimsAddClaimParty(claim.uuid, body),
    // An attorney opens the incident file if needed and turns its hold on.
    { areas: ["incident_files", "legal_hold"] },
  );
  const form = useForm<StakeholderFormValues>({
    resolver: zodResolver(stakeholderPartySchema),
    defaultValues: emptyValues(party, initialRole),
  });
  const role = form.watch("role");
  const hint = role === "adjuster" ? adjusterHint(claim) : PARTY_ROLE_HINTS[role];
  // A claim without a driver gets one here too: "Driver" sets the claim's own
  // driver (`first_driver_uuid`), not a party.
  const offersDriver = !party && !claim.first_driver;
  // A seeded person (driver, file owner) keeps their own role in the list.
  const roleOptions =
    party && !ROLE_SELECT.some((option) => option.value === party.role)
      ? [...ROLE_SELECT, { value: party.role, label: partyRoleLabel(party.role) }]
      : offersDriver
        ? [{ value: DRIVER_ROLE, label: "Driver" }, ...ROLE_SELECT]
        : ROLE_SELECT;

  // Once: the dialog stays on "Driver" while it fades out.
  const handedOver = useRef(false);
  useEffect(() => {
    if (!offersDriver || role !== DRIVER_ROLE || handedOver.current) return;
    handedOver.current = true;
    onChooseDriver();
  }, [offersDriver, role, onChooseDriver]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit((values) => {
      const name = values.name.trim() || null;
      const organization = values.organization.trim() || null;
      save.mutate(
        {
          partyUuid: party?.uuid ?? null,
          body: {
            role: values.role as PartyCreate["role"],
            name,
            organization,
            phone_or_email: values.phoneOrEmail.trim() || null,
          },
        },
        {
          onSuccess: () => {
            showSuccessToast(
              party
                ? "Stakeholder saved"
                : `Added ${name ?? organization ?? ""} as ${partyRoleLabel(values.role).toLowerCase()}`,
            );
            if (values.role === "attorney" && party?.role !== "attorney")
              showInfoToast(HOLD_NOTICE);
            onOpenChange(false);
          },
          onError: (e) => reportWriteError(e, "Couldn't save the person", setError),
        },
      );
    })(event);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!save.isPending) onOpenChange(next);
      }}
      title={party ? "Edit person" : "Add a person"}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel={party ? "Save" : "Add"}
          isPending={save.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-2">
          <EditSelectField
            control={form.control}
            name="role"
            label="Role"
            options={roleOptions}
            required
          />
          {hint ? <p className="text-sm/5 font-medium text-accent-orange">{hint}</p> : null}
          <EditTextField control={form.control} name="name" label="Name" />
          <EditTextField control={form.control} name="organization" label="Company or agency" />
          <EditTextField control={form.control} name="phoneOrEmail" label="Phone or email" />
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}

/** The role value that hands Add a person over to the driver dialog. */
const DRIVER_ROLE = "driver";

const SEEDED_ROLE_SELECT = {
  driver: [{ value: "driver", label: "Driver" }],
  owner: [{ value: "owner", label: "Claim owner" }],
} as const;

/**
 * ✎ on the claim's own driver or owner (S17.8): the role stays theirs (shown
 * in the list, fixed) and the dialog names someone else in it —
 * `PATCH /claims/{uuid}` with `first_driver_uuid` / `owner_user_uuid`. Also
 * where a claim without a driver gets one (Add a person › Driver). A new
 * driver's truck and trailer on the incident day are offered with it: linked
 * by default when the claim has none, else on "Use it".
 */
function SeededPersonDialog({
  claim,
  role,
  open,
  onOpenChange,
}: {
  claim: ClaimDetailRead;
  role: SeededRole;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const [error, setError] = useState<string | null>(null);
  const patch = usePatchClaim(claim.uuid);
  const current = role === "driver" ? (claim.first_driver?.uuid ?? "") : (claim.owner?.uuid ?? "");
  const form = useForm<{ role: string; person: string }>({
    defaultValues: { role, person: current },
  });
  const companyUuid = claim.company?.uuid;
  const person = useWatch({ control: form.control, name: "person" });
  const day = splitIncidentMoment(claim.incident_date).date;
  const suggestion = useDriverUnits(
    claim.uuid,
    role === "driver" && person && person !== current ? person : null,
    day,
  );
  const offer = unitsToOffer(suggestion, {
    truck: claim.truck?.uuid ?? "",
    trailer: claim.trailer?.uuid ?? "",
  });
  // null = the default: link them when the claim has no truck yet.
  const [linkUnits, setLinkUnits] = useState<boolean | null>(null);
  const linking = Boolean(offer) && (linkUnits ?? !claim.truck);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const person = form.getValues("person");
    if (!person) {
      setError(role === "driver" ? "Choose the driver." : "Choose the claim owner.");
      return;
    }
    if (person === current) {
      onOpenChange(false);
      return;
    }
    const body: ClaimUpdate =
      role === "driver" ? { first_driver_uuid: person } : { owner_user_uuid: person };
    if (role === "driver" && linking && offer) {
      if (offer.truck) body.truck_uuid = offer.truck.uuid;
      if (offer.trailer) body.trailer_uuid = offer.trailer.uuid;
    }
    patch.mutate(body, {
      onSuccess: () => {
        showSuccessToast(
          role === "driver" ? (current ? "Driver changed" : "Driver added") : "Claim owner changed",
        );
        onOpenChange(false);
      },
      onError: (e) => reportWriteError(e, "Couldn't save the person", setError),
    });
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!patch.isPending) onOpenChange(next);
      }}
      title={role === "driver" && !current ? "Add the driver" : "Edit person"}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Save"
          isPending={patch.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-2">
          <EditSelectField
            control={form.control}
            name="role"
            label="Role"
            options={SEEDED_ROLE_SELECT[role]}
            disabled
          />
          <EditEntityField
            control={form.control}
            name="person"
            label={role === "driver" ? "Driver" : "Claim owner"}
            entityType={role === "driver" ? "driver" : "user"}
            params={companyUuid ? { companyUuid } : undefined}
            // The claim's own name when the picker can't resolve them under
            // the current selection (it read "Choose" for a set owner).
            selectedLabel={
              role === "driver" ? claim.first_driver?.full_name : claim.owner?.full_name
            }
            required
          />
          {suggestion && offer ? (
            <DriverUnitsHint
              text={
                linking
                  ? `${driverUnitsSentence(suggestion, offer, day)}. ${
                      offer.truck && offer.trailer ? "They’re" : "It’s"
                    } linked to the claim too when you save`
                  : driverUnitsSentence(suggestion, offer, day)
              }
              actionLabel={
                linking ? "Don’t link" : offer.truck && offer.trailer ? "Use them" : "Use it"
              }
              onAction={() => setLinkUnits(!linking)}
            />
          ) : null}
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}
