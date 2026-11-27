"use client";

import { useState } from "react";

import type {
  MailSecurityBlockSenderRequestMatch,
  MailSecurityBlockSenderRequestScope,
  MailSecurityVerdictDetail,
} from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DisclosureSection, FormModal, SegmentedControl } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Label } from "@/shared/ui/components/label";
import { DetailPanelBody } from "@/shared/ui/detail-shell";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconCheckCircle } from "@/shared/ui/icons";
import { SettingsSectionNotice } from "@/shared/ui/settings-page";

import {
  useBlockVerdictSenderMutation,
  useReleaseVerdictMutation,
  useVerdictDetailQuery,
} from "../hooks/use-verdicts";
import {
  MAIL_SECURITY_BLOCK_SCOPE_LABELS,
  MAIL_SECURITY_MATCH_LABELS,
  mailSecurityCategoryLabel,
  mailSecurityVerdictModeLabel,
} from "../model/labels";
import { mailSecurityActionTakenLabel } from "../model/levels";
import { MailSecurityLevelBadge } from "./mail-security-level-badge";

export const VERDICT_RELEASED_MESSAGE = "You marked this as safe";

export type VerdictAction = "release" | "block-sender";
export type VerdictActionSuccess = (
  verdict: MailSecurityVerdictDetail,
  action: VerdictAction,
) => void;

export type VerdictDetailSheetProps = {
  /** The verdict to show (`MessageSecurity.verdict_uuid`, a verdict log row's `uuid`). */
  verdictUuid: string | null | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * After a successful release / block-sender, with the updated detail — the
   * inbox patches its own `MessageResponse.security` here (the entity caches
   * are already refreshed by the mutation hooks).
   */
  onActionSuccess?: VerdictActionSuccess;
  /**
   * Whether this viewer may release / block on THIS verdict. Omitted: anyone
   * with `personal_integration:update` or `mail_security:manage`. A host that
   * knows the mailbox (the verdict log) passes it — a member's verdict seen
   * with `mail_security:read` alone is a 403 to act on.
   */
  canAct?: boolean;
};

/**
 * "Why?" for one verdict: `GET /mail-security/verdicts/{uuid}` in a modal
 * (`FormModal`, 660px; full width on a phone). The reasons as a bullet list; signals and the
 * action audit in a collapsed "Details"; "This is safe" (release, optionally
 * trusting the sender) and "Block sender" (address / domain; this mailbox, or
 * the whole organization with `mail_security:manage`). Actions show only with
 * `personal_integration:update` or `mail_security:manage`; a released verdict
 * reads "You marked this as safe" instead.
 */
export function VerdictDetailSheet({
  verdictUuid,
  open,
  onOpenChange,
  onActionSuccess,
  canAct,
}: VerdictDetailSheetProps) {
  const detail = useVerdictDetailQuery(verdictUuid, { enabled: open });

  return (
    <FormModal open={open} onOpenChange={onOpenChange} title="Why it was flagged" size="md">
      <ReportingBoundary name="mail-security-verdict-detail">
        <DetailPanelBody
          isLoading={detail.isPending && detail.fetchStatus !== "idle"}
          isError={detail.isError}
          errorMessage="Couldn't load this verdict."
          detail={detail.data}
          notFoundMessage="This verdict is not available."
          render={(verdict) => (
            <VerdictDetailBody
              verdict={verdict}
              onActionSuccess={onActionSuccess}
              canAct={canAct}
            />
          )}
        />
      </ReportingBoundary>
    </FormModal>
  );
}

function VerdictDetailBody({
  verdict,
  onActionSuccess,
  canAct,
}: {
  verdict: MailSecurityVerdictDetail;
  onActionSuccess?: VerdictActionSuccess;
  canAct?: boolean;
}) {
  const canUpdateOwn = useCan(PERMISSIONS.PERSONAL_INTEGRATION_UPDATE);
  const canManage = useCan(PERMISSIONS.MAIL_SECURITY_MANAGE);
  const released = Boolean(verdict.released_at);
  const reasons = verdict.reasons ?? [];
  const sender = verdict.sender_name
    ? `${verdict.sender_name}${verdict.sender_email ? ` <${verdict.sender_email}>` : ""}`
    : (verdict.sender_email ?? "Unknown sender");

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <MailSecurityLevelBadge level={verdict.level} />
          {verdict.mode === "shadow" ? (
            <span className="text-xs text-label-tertiary">
              {mailSecurityVerdictModeLabel(verdict.mode)} — not shown to the user
            </span>
          ) : null}
        </div>
        <h2 className="text-lg leading-7 font-medium break-words text-label">
          {verdict.subject || "(No subject)"}
        </h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-label-tertiary">From</dt>
          <dd className="min-w-0 break-words text-label">{sender}</dd>
          <dt className="text-label-tertiary">Mailbox</dt>
          <dd className="min-w-0 break-words text-label">{verdict.mailbox_email}</dd>
          <dt className="text-label-tertiary">Received</dt>
          <dd className="text-label">{formatDateTime(verdict.received_at)}</dd>
          <dt className="text-label-tertiary">Action</dt>
          <dd className="text-label">
            {mailSecurityActionTakenLabel(verdict.action_taken)}
            {verdict.enforced ? "" : " (not applied)"}
          </dd>
        </dl>
      </header>

      {released ? (
        <SettingsSectionNotice icon={<IconCheckCircle className="text-accent-green" />}>
          {VERDICT_RELEASED_MESSAGE}
        </SettingsSectionNotice>
      ) : null}

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-label">Why it was flagged</h3>
        {reasons.length > 0 ? (
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-label-secondary">
            {reasons.map((reason, index) => (
              <li key={`${index}-${reason}`}>{reason}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-label-secondary">No reasons were recorded.</p>
        )}
      </section>

      {!released && (canAct ?? (canUpdateOwn || canManage)) ? (
        <VerdictActions
          verdict={verdict}
          canBlockOrg={canManage}
          onActionSuccess={onActionSuccess}
        />
      ) : null}

      <DisclosureSection title="Details">
        <VerdictAudit verdict={verdict} />
      </DisclosureSection>
    </div>
  );
}

function VerdictActions({
  verdict,
  canBlockOrg,
  onActionSuccess,
}: {
  verdict: MailSecurityVerdictDetail;
  canBlockOrg: boolean;
  onActionSuccess?: VerdictActionSuccess;
}) {
  const release = useReleaseVerdictMutation();
  const block = useBlockVerdictSenderMutation();
  const [trustSender, setTrustSender] = useState(false);

  const matchOptions = (["address", "domain"] as const)
    .filter((match) => (match === "address" ? verdict.sender_email : verdict.sender_domain))
    .map((match) => ({ value: match, label: MAIL_SECURITY_MATCH_LABELS[match] }));
  const [match, setMatch] = useState<MailSecurityBlockSenderRequestMatch>(
    matchOptions[0]?.value ?? "address",
  );
  const [scope, setScope] = useState<MailSecurityBlockSenderRequestScope>("mailbox");
  const busy = release.isPending || block.isPending;

  return (
    <section className="flex flex-col gap-4 rounded-[10px] border border-line p-3">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Checkbox
            id={`trust-sender-${verdict.uuid}`}
            checked={trustSender}
            onCheckedChange={(checked) => setTrustSender(checked === true)}
            disabled={busy}
          />
          <Label htmlFor={`trust-sender-${verdict.uuid}`} className="text-sm text-label">
            Also trust this sender
          </Label>
        </div>
        <Button
          type="button"
          variant="outline"
          className="self-start"
          disabled={busy}
          onClick={() =>
            release.mutate(
              { verdictUuid: verdict.uuid, approve_sender: trustSender },
              { onSuccess: (next) => onActionSuccess?.(next, "release") },
            )
          }
        >
          {release.isPending ? "Marking as safe…" : "This is safe"}
        </Button>
      </div>

      {matchOptions.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              ariaLabel="Block by"
              size="sm"
              value={match}
              onValueChange={setMatch}
              options={matchOptions}
            />
            {canBlockOrg ? (
              <SegmentedControl
                ariaLabel="Block for"
                size="sm"
                value={scope}
                onValueChange={setScope}
                options={(["mailbox", "org"] as const).map((value) => ({
                  value,
                  label: MAIL_SECURITY_BLOCK_SCOPE_LABELS[value],
                }))}
              />
            ) : null}
          </div>
          <Button
            type="button"
            variant="outline"
            className="self-start text-accent-red"
            disabled={busy}
            onClick={() =>
              block.mutate(
                { verdictUuid: verdict.uuid, match, scope: canBlockOrg ? scope : "mailbox" },
                { onSuccess: (next) => onActionSuccess?.(next, "block-sender") },
              )
            }
          >
            {block.isPending ? "Blocking…" : "Block sender"}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function VerdictAudit({ verdict }: { verdict: MailSecurityVerdictDetail }) {
  const signals = verdict.signals ?? [];
  const actions = verdict.actions ?? [];
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h4 className="text-xs font-medium text-label-tertiary uppercase">Signals</h4>
        {signals.length > 0 ? (
          <ul className="flex flex-col gap-1.5 text-sm">
            {signals.map((signal, index) => (
              <li key={`${signal.code}-${index}`} className="flex flex-col">
                <span className="text-label">{signal.reason}</span>
                <span className="text-xs text-label-tertiary">
                  {[
                    signal.code,
                    signal.category ? mailSecurityCategoryLabel(signal.category) : null,
                    signal.weight != null ? `weight ${signal.weight}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-label-secondary">No signals.</p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <h4 className="text-xs font-medium text-label-tertiary uppercase">Actions</h4>
        {actions.length > 0 ? (
          <ul className="flex flex-col gap-1.5 text-sm">
            {actions.map((action) => (
              <li key={action.uuid} className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-label">
                  {action.action} · {action.actor_type}
                  {action.ok ? "" : " · failed"}
                </span>
                <span className="text-xs text-label-tertiary">
                  {formatDateTime(action.created_at)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-label-secondary">No actions yet.</p>
        )}
      </div>
    </>
  );
}
