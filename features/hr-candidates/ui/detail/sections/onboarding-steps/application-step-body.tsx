"use client";

import { useState } from "react";

import { LinkChannel, type CaseDetailRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import { useCandidateApplicationLink } from "../../../../hooks/use-candidate-application-link";
import { useCandidateApplicationQuery } from "../../../../hooks/use-candidate-application-query";
import { useCandidateHiringCaseQuery } from "../../../../hooks/use-candidate-hiring-case-query";
import {
  applicationLinkStatus,
  defaultLinkChannels,
  driverTypeOptions,
} from "../../../../lib/application-link";
import { ChannelChip, StepBodyBlock, StepBodyDivider } from "./step-body-parts";

const ACTION_CLASS = "h-9 gap-1.5 rounded-xl px-3";

const CHANNEL_CHIPS = [
  { channel: LinkChannel.sms, label: "Text" },
  { channel: LinkChannel.email, label: "Email" },
] as const;

/**
 * Text / Email chips, "Send application link" and "Copy link". Mounted once
 * the case has loaded, so the chips start from what the person can receive
 * (a phone → Text, an email → Email); Send needs at least one ticked. Copy link
 * sends nothing, so it ignores the chips.
 */
const ApplicationLinkControls = ({
  candidateUuid,
  hiringCase,
  linkSent,
}: {
  candidateUuid: string;
  hiringCase: CaseDetailRead;
  linkSent: boolean;
}) => {
  const [channels, setChannels] = useState<LinkChannel[]>(() => defaultLinkChannels(hiringCase));
  const { sendLink, isSending, copyLink, isCopying } = useCandidateApplicationLink(candidateUuid);

  const toggle = (channel: LinkChannel, on: boolean) =>
    setChannels((prev) =>
      // Rebuilt in the chips' order, whatever order they were ticked in.
      CHANNEL_CHIPS.map((chip) => chip.channel).filter((c) =>
        c === channel ? on : prev.includes(c),
      ),
    );

  return (
    <div className="flex flex-wrap items-start gap-2">
      {CHANNEL_CHIPS.map(({ channel, label }) => (
        <ChannelChip
          key={channel}
          label={label}
          checked={channels.includes(channel)}
          disabled={isSending}
          onCheckedChange={(on) => toggle(channel, on)}
        />
      ))}
      <Button
        variant="outline"
        className={ACTION_CLASS}
        disabled={isSending || channels.length === 0}
        onClick={() => sendLink(channels)}
      >
        {linkSent ? "Resend application link" : "Send application link"}
      </Button>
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
        <TooltipContent>A new link — the driver&apos;s previous one stops working</TooltipContent>
      </Tooltip>
    </div>
  );
};

/**
 * Expanded application row (Figma 5388:97374): the CDL fields — License
 * number, State, Driver type — as 50px float-label fields with the label kept
 * at the top, then the link actions. The fields show what the application says
 * (the license number only as "Ends in 4821" — the server never returns it in
 * clear) and the case's position type; none is editable here: the backend
 * takes them only through the driver's form or a staff edit of the
 * application with a reason. Driver type lists the three positions a driver's
 * application takes; a `staff` case shows its own value. The CDL actions
 * belong to the CDL verification board, not here. Under the fields, where the
 * application stands and the link actions: "Send application link" (on the
 * ticked Text / Email) and "Copy link" — both replace the driver's previous
 * link. A read-only case, or a recruiter without `hiring_case:update`, sees
 * the state only.
 */
export const ApplicationStepBody = ({
  candidateUuid,
  readOnly,
}: {
  candidateUuid: string;
  readOnly: boolean;
}) => {
  const { data: application } = useCandidateApplicationQuery(candidateUuid);
  const { data: hiringCase } = useCandidateHiringCaseQuery(candidateUuid);
  const canUpdate = useCan(PERMISSIONS.HIRING_CASE_UPDATE);

  const licenseField = (key: string) =>
    application?.license?.fields.find((field) => field.key === key)?.value ?? "";
  const positionType = hiringCase?.position_type ?? "";
  const canSend = canUpdate && !readOnly;

  return (
    <>
      <StepBodyBlock>
        <div className="flex flex-wrap items-start gap-2">
          <div className="group relative w-65">
            <FloatingLabel standalone floated>
              License number
            </FloatingLabel>
            <Input
              readOnly
              value={String(licenseField("license_number"))}
              placeholder="Not entered"
              aria-label="License number"
              className={cn(floatingFieldInputClassName, floatingFieldFloatedPadding)}
            />
          </div>
          <div className="group relative w-25">
            <FloatingLabel standalone floated>
              State
            </FloatingLabel>
            <Input
              readOnly
              value={String(licenseField("license_state"))}
              placeholder="--"
              aria-label="State"
              className={cn(floatingFieldInputClassName, floatingFieldFloatedPadding)}
            />
          </div>
          <div className="group relative w-65">
            <FloatingLabel standalone floated floatOnFocus={false} trailingIcon>
              Driver type
            </FloatingLabel>
            <Select value={positionType} disabled>
              <SelectTrigger
                aria-label="Driver type"
                className={cn(floatingFieldSelectClassName, floatingFieldFloatedPadding)}
              >
                <SelectValue placeholder="Not set" />
              </SelectTrigger>
              <SelectContent>
                {driverTypeOptions(positionType).map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </StepBodyBlock>
      {application ? (
        <>
          <StepBodyDivider />
          <StepBodyBlock className="gap-2">
            <p className="text-sm/5 font-medium text-label-tertiary">
              {applicationLinkStatus(application)}
            </p>
            {canSend && hiringCase ? (
              <ApplicationLinkControls
                candidateUuid={candidateUuid}
                hiringCase={hiringCase}
                linkSent={Boolean(application.sidebar.app_link_sent_at)}
              />
            ) : null}
          </StepBodyBlock>
        </>
      ) : null}
    </>
  );
};
