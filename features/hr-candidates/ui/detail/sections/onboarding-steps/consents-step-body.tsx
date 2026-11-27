"use client";

import { useState, type ReactNode } from "react";

import type { ChannelOutcome, ConsentRequestRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconDownload01, IconSend01 } from "@/shared/ui/icons";

import {
  useCandidateConsentsQuery,
  useConsentErrorToast,
  useCopyConsentLink,
  useDownloadSignedConsents,
  useSendConsentsMutation,
} from "../../../../hooks/use-candidate-consents";
import {
  consentChannelsToVia,
  currentConsentRequest,
  defaultConsentChannels,
  describeConsentState,
  formatConsentChannelOutcome,
  isConsentPacketComplete,
  missingConsentTitles,
  signedConsentRequest,
  type ConsentChannels,
} from "../../../../lib/consents-format";
import { ChannelChip, StepBodyBlock, StepBodyDivider } from "./step-body-parts";

const ACTION_CLASS = "h-9 gap-1.5 rounded-xl px-3";

/**
 * "Copy link": a fresh link sent nowhere. Each copy replaces the driver's
 * link, which the tooltip says before the click.
 */
const CopyConsentLinkButton = ({ candidateUuid }: { candidateUuid: string }) => {
  const { copyLink, isCopying } = useCopyConsentLink(candidateUuid);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          className={ACTION_CLASS}
          disabled={isCopying}
          onClick={() => void copyLink()}
        >
          Copy link
        </Button>
      </TooltipTrigger>
      <TooltipContent>Copying makes a new link; the old one stops working</TooltipContent>
    </Tooltip>
  );
};

/** "Download signed copy": the signed packet's combined PDF. */
const DownloadSignedConsentsButton = ({
  candidateUuid,
  request,
}: {
  candidateUuid: string;
  request: ConsentRequestRead;
}) => {
  const download = useDownloadSignedConsents(candidateUuid);
  return (
    <Button
      variant="outline"
      className={ACTION_CLASS}
      disabled={download.isPending}
      onClick={() => download.mutate(request)}
    >
      {download.isPending ? (
        <Spinner className="size-4" />
      ) : (
        <IconDownload01 className="size-4" aria-hidden="true" />
      )}
      Download signed copy
    </Button>
  );
};

/**
 * Text / Email chips, the Send / Resend button and Copy link, then `extra`
 * (the download). Mounted once the packets have loaded, so the chips start
 * from the channels the current packet went out on. Under the chips, what
 * each channel did on the last send from here.
 */
const ConsentSendControls = ({
  candidateUuid,
  request,
  extra,
}: {
  candidateUuid: string;
  request: ConsentRequestRead | null;
  extra: ReactNode;
}) => {
  const [channels, setChannels] = useState<ConsentChannels>(() => defaultConsentChannels(request));
  const [outcomes, setOutcomes] = useState<ChannelOutcome[] | null>(null);
  const send = useSendConsentsMutation(candidateUuid);
  const showConsentError = useConsentErrorToast();
  const via = consentChannelsToVia(channels);

  const onSend = () => {
    setOutcomes(null);
    send.mutate(
      { via },
      {
        onSuccess: (response) => setOutcomes(response.channels),
        onError: (error) => showConsentError(error, "Couldn't send the consent forms."),
      },
    );
  };

  return (
    <StepBodyBlock className="gap-2">
      <div className="flex flex-wrap items-start gap-2">
        <ChannelChip
          label="Text"
          checked={channels.text}
          disabled={send.isPending}
          onCheckedChange={(text) => setChannels((prev) => ({ ...prev, text }))}
        />
        <ChannelChip
          label="Email"
          checked={channels.email}
          disabled={send.isPending}
          onCheckedChange={(email) => setChannels((prev) => ({ ...prev, email }))}
        />
        <Button
          className={ACTION_CLASS}
          disabled={send.isPending || via.length === 0}
          onClick={onSend}
        >
          {send.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <IconSend01 className="size-4" aria-hidden="true" />
          )}
          {request ? "Resend" : "Send"}
        </Button>
        <CopyConsentLinkButton candidateUuid={candidateUuid} />
        {extra}
      </div>
      {outcomes && outcomes.length > 0 ? (
        <ul className="flex flex-col text-sm/5 font-medium text-label-tertiary" aria-live="polite">
          {outcomes.map((outcome) => (
            <li key={outcome.channel}>{formatConsentChannelOutcome(outcome)}</li>
          ))}
        </ul>
      ) : null}
    </StepBodyBlock>
  );
};

/**
 * Expanded "Consents" row (Figma 5388:97095): what the forms are, where the
 * packet stands (`GET …/consents` — progress, what's missing), how to send
 * them again by text, email or both, or copy a fresh link. Once every required
 * consent is signed the backend refuses both (409), so only "Download signed
 * copy" stays. A hired / archived case, or a recruiter without
 * `hiring_consent:send`, sees the state and the download only — a download is
 * a read, and the packets only load with `hiring_consent:read`.
 */
export const ConsentsStepBody = ({
  candidateUuid,
  readOnly,
}: {
  candidateUuid: string;
  readOnly: boolean;
}) => {
  const canSend = useCan(PERMISSIONS.HIRING_CONSENT_SEND);
  const { data: packet, isLoading, isError } = useCandidateConsentsQuery(candidateUuid);
  const request = currentConsentRequest(packet);
  const missing = packet && !packet.signed ? missingConsentTitles(packet) : [];
  const signedRequest = signedConsentRequest(packet);
  const canCommand = !readOnly && canSend && !isLoading && !isConsentPacketComplete(packet);
  const download = signedRequest ? (
    <DownloadSignedConsentsButton candidateUuid={candidateUuid} request={signedRequest} />
  ) : null;

  return (
    <>
      <StepBodyBlock>
        <p className="text-sm/5 font-semibold text-label">Send consent forms</p>
        <p className="text-sm/5 font-medium text-label-tertiary">
          {request ? "Resend" : "Send"} the FCRA, PSP, MVR, and drug and alcohol consents by text,
          email, or both.
        </p>
        {isLoading ? (
          <Skeleton className="mt-1 h-4 w-56" />
        ) : isError ? (
          <p className="text-sm/5 font-medium text-label-tertiary">
            Couldn&apos;t load the consent forms.
          </p>
        ) : packet ? (
          <>
            <p className="text-sm/5 font-medium text-label-secondary">
              {describeConsentState(packet, request)}
            </p>
            {missing.length > 0 ? (
              <p className="text-sm/5 font-medium text-label-tertiary">
                Missing: {missing.join(", ")}
              </p>
            ) : null}
          </>
        ) : null}
      </StepBodyBlock>
      {canCommand ? (
        <>
          <StepBodyDivider />
          <ConsentSendControls candidateUuid={candidateUuid} request={request} extra={download} />
        </>
      ) : download ? (
        <>
          <StepBodyDivider />
          <StepBodyBlock>
            <div className="flex flex-wrap items-start gap-2">{download}</div>
          </StepBodyBlock>
        </>
      ) : null}
    </>
  );
};
