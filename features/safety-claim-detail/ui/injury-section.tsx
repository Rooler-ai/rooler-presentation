"use client";

import { useEffect, useState } from "react";

import { useMe } from "@/entities/user";
import {
  claimsOshaLogged,
  claimsOshaReported,
  claimsPutInjury,
} from "@/shared/api/generated/claims/claims";
import type { ClaimDetailRead, InjuryRead, InjuryUpdate } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";

import { useClaimInjuryQuery } from "../hooks/use-claim-detail-queries";
import { useClaimMutation } from "../hooks/use-claim-mutation";
import { INJURY_COVERAGE_LABELS } from "../lib/claim-labels";
import { formatDateTimeLabel, formatLongDate } from "../lib/dates";
import { reportWriteError } from "../lib/write-errors";
import {
  ChoiceSelect,
  ClaimCard,
  DetailRow,
  Field,
  FormErrors,
  inputClass,
  RadioChips,
  SectionLabel,
} from "./primitives";

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const EMPLOYEE_OPTIONS = [
  { value: "yes", label: "Company employee" },
  { value: "no", label: "Owner-operator" },
] as const;

const COVERAGE_OPTIONS = Object.entries(INJURY_COVERAGE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const FLAGS: {
  key: "died" | "hospitalized" | "amputation_or_eye_loss" | "restricted" | "beyond_first_aid";
  label: string;
}[] = [
  { key: "died", label: "The driver died" },
  { key: "hospitalized", label: "Admitted to a hospital as an in-patient" },
  { key: "amputation_or_eye_loss", label: "Amputation or loss of an eye" },
  { key: "restricted", label: "Restricted work or job transfer" },
  { key: "beyond_first_aid", label: "Treatment beyond first aid" },
];

const toYesNo = (v: boolean | null | undefined) => (v === true ? "yes" : v === false ? "no" : "");
const fromYesNo = (v: string) => (v === "yes" ? true : v === "no" ? false : null);

/**
 * Driver injury claims: the medical answers and the OSHA deadlines. Only for
 * people with medical access (claim:medical_read, or owning the claim — the
 * file owner can see it too, which the client can't tell); a 403 hides it.
 */
export function InjurySection({ claim }: { claim: ClaimDetailRead }) {
  const { user } = useMe();
  const canMedical = useCan(PERMISSIONS.CLAIM_MEDICAL_READ);
  const isOwner = Boolean(user?.uuid && claim.owner?.uuid === user.uuid);
  const isInjury = claim.claim_type === "driver_injury";
  const injury = useClaimInjuryQuery(claim.uuid, isInjury && (canMedical || isOwner));

  if (!isInjury || !injury.data) return null;
  return <InjuryCard claim={claim} injury={injury.data} />;
}

function InjuryCard({ claim, injury }: { claim: ClaimDetailRead; injury: InjuryRead }) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const [draft, setDraft] = useState<InjuryUpdate>({});
  const [daysAway, setDaysAway] = useState("");
  const [error, setError] = useState<string | null>(null);
  const save = useClaimMutation(claim.uuid, (body: InjuryUpdate) =>
    claimsPutInjury(claim.uuid, body),
  );
  const reported = useClaimMutation(claim.uuid, () => claimsOshaReported(claim.uuid, {}));
  const logged = useClaimMutation(claim.uuid, () => claimsOshaLogged(claim.uuid, {}));

  useEffect(() => {
    setDraft({
      employee: injury.employee ?? null,
      coverage: (injury.coverage as InjuryUpdate["coverage"]) ?? null,
      ability_affected: injury.ability_affected ?? null,
      died: injury.died ?? false,
      hospitalized: injury.hospitalized ?? false,
      amputation_or_eye_loss: injury.amputation_or_eye_loss ?? false,
      restricted: injury.restricted ?? false,
      beyond_first_aid: injury.beyond_first_aid ?? false,
      notes: injury.notes ?? "",
    });
    setDaysAway(injury.days_away != null ? String(injury.days_away) : "");
  }, [injury]);

  const set = (patch: InjuryUpdate) => {
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const submit = () => {
    const days = daysAway.trim() === "" ? null : Number(daysAway);
    if (days !== null && (!Number.isInteger(days) || days < 0 || days > 366)) {
      setError("Enter the days away from work, 0 to 366.");
      return;
    }
    save.mutate(
      { ...draft, notes: draft.notes?.trim() || null, days_away: days },
      {
        onSuccess: () => showSuccessToast("Injury details saved"),
        onError: (e) => reportWriteError(e, "Couldn't save the injury details", setError),
      },
    );
  };

  const stamp = (which: "reported" | "logged") => {
    const m = which === "reported" ? reported : logged;
    m.mutate(undefined, {
      onSuccess: () =>
        showSuccessToast(
          which === "reported" ? "Recorded as reported to OSHA" : "Recorded on the OSHA 300 log",
        ),
      onError: (e) => reportWriteError(e, "Couldn't record it", setError),
    });
  };

  return (
    <ClaimCard className="flex flex-col gap-3.5 px-5 py-[18px]">
      <div className="flex flex-col gap-1">
        <SectionLabel>Driver injury</SectionLabel>
        <p className="text-[13px] text-label-secondary">
          Medical details are visible only to the file owner, the claim owner and people with HR
          access.
        </p>
      </div>

      {injury.dispatch_note ? (
        <p className="rounded-lg border border-accent-orange/40 bg-accent-orange/10 px-3 py-2.5 text-[13px] text-accent-orange">
          {injury.dispatch_note}
        </p>
      ) : null}

      <dl>
        <DetailRow label="OSHA recordable">
          {injury.osha_recordable == null ? "Not known yet" : injury.osha_recordable ? "Yes" : "No"}
        </DetailRow>
        {injury.on_osha_log ? (
          <DetailRow label="OSHA 300 log">
            {injury.osha_logged_at
              ? `Entered ${formatLongDate(injury.osha_logged_at)}`
              : `Due ${formatLongDate(injury.osha_log_due_on)}`}
          </DetailRow>
        ) : null}
        {injury.report_exempt ? (
          <DetailRow label="Report to OSHA">
            {injury.report_exempt_reason ?? "Not required"}
          </DetailRow>
        ) : injury.osha_report_due_at ? (
          <DetailRow label="Report to OSHA">
            {injury.osha_reported_at
              ? `Reported ${formatDateTimeLabel(injury.osha_reported_at)}`
              : `Due ${formatDateTimeLabel(injury.osha_report_due_at)}`}
          </DetailRow>
        ) : null}
      </dl>

      {canUpdate ? (
        <div className="flex flex-wrap gap-2">
          {injury.osha_report_due_at && !injury.osha_reported_at && !injury.report_exempt ? (
            <Button
              variant="outline"
              className="min-h-11"
              disabled={reported.isPending}
              onClick={() => stamp("reported")}
            >
              Reported to OSHA
            </Button>
          ) : null}
          {injury.on_osha_log && !injury.osha_logged_at ? (
            <Button
              variant="outline"
              className="min-h-11"
              disabled={logged.isPending}
              onClick={() => stamp("logged")}
            >
              Entered on the OSHA 300 log
            </Button>
          ) : null}
        </div>
      ) : null}

      <fieldset disabled={!canUpdate} className="flex flex-col gap-3">
        <Field label="Who is the driver?">
          <RadioChips
            label="Who is the driver?"
            options={EMPLOYEE_OPTIONS}
            value={toYesNo(draft.employee)}
            onChange={(v) => set({ employee: fromYesNo(v) })}
          />
        </Field>
        <Field label="Who covers the driver?">
          <ChoiceSelect
            ariaLabel="Who covers the driver?"
            value={draft.coverage ?? ""}
            onChange={(v) => set({ coverage: v as InjuryUpdate["coverage"] })}
            options={COVERAGE_OPTIONS}
          />
        </Field>
        <Field label="Did the injury affect the driver’s ability to drive?">
          <RadioChips
            label="Did the injury affect the driver’s ability to drive?"
            options={YES_NO}
            value={toYesNo(draft.ability_affected)}
            onChange={(v) => set({ ability_affected: fromYesNo(v) })}
          />
        </Field>
        <div className="flex flex-col gap-2">
          {FLAGS.map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2.5 text-sm text-label">
              <Checkbox
                checked={draft[key] === true}
                onCheckedChange={(v) => set({ [key]: v === true })}
              />
              {label}
            </label>
          ))}
        </div>
        <Field label="Days away from work" htmlFor="injury-days-away" className="max-w-[220px]">
          <Input
            id="injury-days-away"
            type="number"
            min={0}
            max={366}
            value={daysAway}
            onChange={(e) => {
              setError(null);
              setDaysAway(e.target.value);
            }}
            className={inputClass}
          />
        </Field>
        <Field label="Notes" htmlFor="injury-notes">
          <Textarea
            id="injury-notes"
            rows={3}
            value={draft.notes ?? ""}
            onChange={(e) => set({ notes: e.target.value })}
            className="bg-surface-secondary"
          />
        </Field>
      </fieldset>
      <FormErrors errors={[error]} />
      {canUpdate ? (
        <Button className="min-h-11 self-start" onClick={submit} disabled={save.isPending}>
          Save injury details
        </Button>
      ) : null}
    </ClaimCard>
  );
}
