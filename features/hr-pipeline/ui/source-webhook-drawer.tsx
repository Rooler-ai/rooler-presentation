"use client";

import { useState, type ReactNode } from "react";

import type { RecruitmentSourceRead, SourceWebhookRead } from "@/entities/hr-pipeline";
import { formatDateTime } from "@/shared/lib/format";
import { useSelectedCompanyUuids, useSingleCompanyId } from "@/shared/tenancy";
import {
  ConfirmDialog,
  FormDrawer,
  copyToClipboardWithToast,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { EntitySelect } from "@/shared/ui/entity-select";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import {
  IconAlertTriangle,
  IconCheckCircle,
  IconCopy06,
  IconInfoCircle,
  IconRefreshCw,
  IconSend01,
} from "@/shared/ui/icons";

import {
  useRotateSourceWebhookSecretMutation,
  useSendTestLeadMutation,
  useSourceWebhookQuery,
} from "../hooks/use-source-webhook";
import {
  DEFAULT_SIGNATURE_HEADER,
  DEFAULT_SIGNATURE_SCHEME,
  parsedLeadRows,
  sourceWebhookErrorKind,
} from "../lib/source-webhook";

const iconButtonClass =
  "size-8 shrink-0 rounded-lg border border-line bg-surface p-0 text-label hover:text-primary [&_svg]:size-4";

const outlineButtonClass =
  "h-8 gap-1.5 rounded-[10px] border-line bg-surface px-3 text-label [&_svg]:size-4";

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-2">
    <h3 className="text-sm leading-5 font-semibold text-label">{title}</h3>
    {children}
  </section>
);

const Note = ({ icon, children }: { icon?: ReactNode; children: ReactNode }) => (
  <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm leading-5 text-label-secondary [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0">
    {icon}
    <div className="min-w-0">{children}</div>
  </div>
);

/**
 * A read-only mono value with a Copy button (`copyLabel` names it in the toast).
 * `secret` adds PostHog's `ph-no-capture`, so session replay never records the value.
 */
const CopyValue = ({
  value,
  copyLabel,
  secret = false,
}: {
  value: string;
  copyLabel: string;
  secret?: boolean;
}) => (
  <div className="flex items-center gap-2">
    <code
      className={`${secret ? "ph-no-capture " : ""}min-w-0 flex-1 rounded-lg border border-line bg-surface-secondary px-2.5 py-1.5 font-mono text-xs leading-5 break-all text-label`}
    >
      {value}
    </code>
    <Button
      type="button"
      variant="ghost"
      className={iconButtonClass}
      aria-label={`Copy ${copyLabel.toLowerCase()}`}
      onClick={() => void copyToClipboardWithToast(value, copyLabel)}
    >
      <IconCopy06 aria-hidden />
    </Button>
  </div>
);

const Code = ({ children }: { children: ReactNode }) => (
  <code className="rounded bg-surface-secondary px-1 font-mono text-xs text-label">{children}</code>
);

/** What a sender has to POST — from the response where the backend says it. */
const SenderHelp = ({ webhook }: { webhook: SourceWebhookRead }) => {
  const header = webhook.signature_header || DEFAULT_SIGNATURE_HEADER;
  const scheme = webhook.signature || DEFAULT_SIGNATURE_SCHEME;
  const sample =
    webhook.sample_body && Object.keys(webhook.sample_body).length > 0
      ? JSON.stringify(webhook.sample_body, null, 2)
      : null;
  return (
    <Block title="What to send">
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-5 text-label-secondary">
        <li>
          POST JSON to the URL above: <Code>lead_id</Code>, <Code>first_name</Code>,{" "}
          <Code>last_name</Code>, <Code>email</Code>, <Code>phone</Code>. Optional: <Code>src</Code>{" "}
          (a tracked link&apos;s slug), <Code>job_title</Code>, and <Code>consent</Code> with{" "}
          <Code>agreed</Code>, <Code>words</Code>, <Code>at</Code>, <Code>form_id</Code>.
        </li>
        <li>
          Sign every request with the header <Code>{header}</Code>: <Code>{scheme}</Code>. A request
          older than 5 minutes is refused.
        </li>
        <li>
          A <Code>lead_id</Code> that was already received is ignored, so a sender can safely retry.
        </li>
        <li>
          A lead without all four consent fields comes in without consent: no AI call and no texts
          go to that person.
        </li>
        <li>Meta Lead Ads: connect them to this webhook through Zapier or Make.</li>
      </ul>
      {sample ? (
        <details className="group rounded-xl border border-line">
          <summary className="cursor-pointer px-3 py-2 text-sm leading-5 font-medium text-label">
            Example body
          </summary>
          <div className="flex flex-col gap-2 border-t border-line p-3">
            <pre className="overflow-x-auto rounded-lg bg-surface-secondary p-2.5 font-mono text-xs leading-5 text-label">
              {sample}
            </pre>
            <div>
              <Button
                type="button"
                variant="outline"
                className={outlineButtonClass}
                onClick={() => void copyToClipboardWithToast(sample, "Example body")}
              >
                <IconCopy06 aria-hidden />
                Copy example
              </Button>
            </div>
          </div>
        </details>
      ) : null}
    </Block>
  );
};

/** "Send test lead" and its result, shown plainly under the button. */
const TestLead = ({ sourceUuid, companyUuid }: { sourceUuid: string; companyUuid: string }) => {
  const test = useSendTestLeadMutation({ sourceUuid, companyUuid });
  const result = test.data;
  return (
    <Block title="Test">
      <p className="text-sm leading-5 text-label-secondary">
        Signs a sample lead with this webhook&apos;s secret and reads it the way a real one is read.
        Nothing is saved.
      </p>
      <div>
        <Button
          type="button"
          variant="outline"
          className={outlineButtonClass}
          disabled={test.isPending}
          onClick={() =>
            test.mutate(undefined, {
              onError: (err) => showApiErrorToast(err, "Could not send the test lead."),
            })
          }
        >
          <IconSend01 aria-hidden />
          {test.isPending ? "Sending…" : "Send test lead"}
        </Button>
      </div>
      {result ? (
        <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
          {result.signature_ok ? (
            <p className="flex items-center gap-1.5 text-sm leading-5 font-medium text-accent-green [&>svg]:size-4">
              <IconCheckCircle aria-hidden />
              The sample was signed and read correctly.
            </p>
          ) : (
            <p className="flex items-center gap-1.5 text-sm leading-5 font-medium text-status-red [&>svg]:size-4">
              <IconAlertTriangle aria-hidden />
              The sample&apos;s signature was refused.
            </p>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm leading-5">
            {parsedLeadRows(result.parsed).map((row) => (
              <div key={row.label} className="contents">
                <dt className="text-label-tertiary">{row.label}</dt>
                <dd className="min-w-0 break-all text-label">{row.value}</dd>
              </div>
            ))}
          </dl>
          <details>
            <summary className="cursor-pointer text-sm leading-5 font-medium text-label-secondary">
              Body sent
            </summary>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-surface-secondary p-2.5 font-mono text-xs leading-5 text-label">
              {JSON.stringify(result.body, null, 2)}
            </pre>
          </details>
        </div>
      ) : null}
    </Block>
  );
};

/**
 * The webhook of one source at one company. The plain secret lives only in
 * this component's state (handed over by the query / rotate, never cached):
 * the drawer's content unmounts on close and a company switch remounts this
 * by `key`, so it is gone with either.
 */
const WebhookForCompany = ({
  source,
  companyUuid,
}: {
  source: RecruitmentSourceRead;
  companyUuid: string;
}) => {
  const [secret, setSecret] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const query = useSourceWebhookQuery({
    sourceUuid: source.uuid,
    companyUuid,
    onSecret: setSecret,
  });
  const rotate = useRotateSourceWebhookSecretMutation({
    sourceUuid: source.uuid,
    companyUuid,
    onSecret: setSecret,
  });

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy>
        <Skeleton className="h-9 rounded-xl" />
        <Skeleton className="h-9 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
    );
  }

  if (query.isError) {
    const kind = sourceWebhookErrorKind(query.error);
    if (kind === "forbidden") {
      return (
        <Note icon={<IconInfoCircle aria-hidden />}>
          You need permission to add leads to see this webhook.
        </Note>
      );
    }
    if (kind === "unconfigured") {
      return (
        <Note icon={<IconInfoCircle aria-hidden />}>
          Lead webhooks aren&apos;t available on this environment yet: it has no public address set
          up. Contact support.
        </Note>
      );
    }
    return (
      <CompactErrorFallback
        message="Couldn't load the webhook."
        onRetry={() => void query.refetch()}
      />
    );
  }

  const webhook = query.data;
  const rotatedOrCreated = webhook.secret_rotated_at
    ? `Rotated ${formatDateTime(webhook.secret_rotated_at)}`
    : webhook.created_at
      ? `Created ${formatDateTime(webhook.created_at)}`
      : null;

  return (
    <div className="flex flex-col gap-5">
      <Block title="URL">
        <CopyValue value={webhook.url} copyLabel="Webhook URL" />
      </Block>

      <Block title="Secret">
        {secret ? (
          <>
            <Note icon={<IconAlertTriangle aria-hidden />}>
              Copy this secret now. It won&apos;t be shown again.
            </Note>
            <CopyValue value={secret} copyLabel="Secret" secret />
          </>
        ) : (
          <>
            <code className="rounded-lg border border-line bg-surface-secondary px-2.5 py-1.5 font-mono text-xs leading-5 text-label-secondary">
              {webhook.secret_masked}
            </code>
            <p className="text-xs leading-4 text-label-tertiary">
              {rotatedOrCreated ? `${rotatedOrCreated}. ` : null}
              The secret is shown only once. Lost it? Rotate it to get a new one.
            </p>
          </>
        )}
        <div>
          <Button
            type="button"
            variant="outline"
            className={outlineButtonClass}
            disabled={rotate.isPending}
            onClick={() => setConfirmRotate(true)}
          >
            <IconRefreshCw aria-hidden />
            Rotate secret
          </Button>
        </div>
      </Block>

      <TestLead sourceUuid={source.uuid} companyUuid={companyUuid} />

      <SenderHelp webhook={webhook} />

      <ConfirmDialog
        open={confirmRotate}
        onOpenChange={setConfirmRotate}
        title="Rotate the secret?"
        description="The current secret stops working at once. Anything that sends leads with it (Zapier, Make, a job board) is refused until you paste in the new one."
        confirmLabel="Rotate"
        pendingLabel="Rotating…"
        isPending={rotate.isPending}
        onConfirm={() =>
          rotate.mutate(undefined, {
            onSuccess: () => {
              setConfirmRotate(false);
              showSuccessToast("Secret rotated. Copy the new one now.");
            },
            onError: (err) => showApiErrorToast(err, "Could not rotate the secret."),
          })
        }
      />
    </div>
  );
};

/**
 * The drawer's body: the company (a webhook is kept per company — under
 * several selected companies the drawer asks for one and leaves the page's
 * selection alone), then that company's webhook.
 */
const SourceWebhookBody = ({ source }: { source: RecruitmentSourceRead }) => {
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const [picked, setPicked] = useState<string | null>(null);
  const companyUuid = singleCompanyId ?? picked;

  return (
    <div className="flex flex-col gap-5">
      {!source.is_active ? (
        <Note icon={<IconInfoCircle aria-hidden />}>
          This source is inactive: new candidates can&apos;t pick it, but leads sent to its webhook
          still arrive.
        </Note>
      ) : null}

      {singleCompanyId === null ? (
        <Block title="Company">
          <p className="text-sm leading-5 text-label-secondary">
            Each company has its own webhook for this source. Pick the company the leads are for.
          </p>
          <EntitySelect
            entityType="company"
            value={picked}
            onChange={setPicked}
            params={{ only: selectedCompanyUuids ?? undefined }}
            placeholder="Pick a company"
          />
        </Block>
      ) : null}

      {companyUuid ? (
        <WebhookForCompany key={companyUuid} source={source} companyUuid={companyUuid} />
      ) : null}
    </div>
  );
};

/**
 * "Webhook" of a hiring source (`lead:create`): the URL to POST leads to, the
 * signing secret (shown once), Rotate secret, Send test lead, and what a
 * sender must post. Read-only drawer — no footer.
 */
export function SourceWebhookDrawer({
  source,
  onOpenChange,
}: {
  source: RecruitmentSourceRead | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDrawer
      open={source !== null}
      onOpenChange={onOpenChange}
      title={source ? `Lead webhook — ${source.name}` : "Lead webhook"}
      size="md"
    >
      {source ? (
        <ReportingBoundary name="hiring-source-webhook" variant="compact">
          <SourceWebhookBody key={source.uuid} source={source} />
        </ReportingBoundary>
      ) : null}
    </FormDrawer>
  );
}
