"use client";

import React, { useEffect, useMemo, useState, type ReactNode } from "react";

import { hrHiringPeopleRevealSsn } from "@/shared/api/generated/hr-hiring-people/hr-hiring-people";
import type { AppHrSchemasCandidateCandidateRead as CandidateRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DetailSideCard, DetailSideCardRow, showApiErrorToast } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconEdit02, IconEye, IconEyeOff } from "@/shared/ui/icons";

import { useCandidateApplicationQuery } from "../../../hooks/use-candidate-application-query";
import { useCandidateHiringCaseQuery } from "../../../hooks/use-candidate-hiring-case-query";
import { useCandidatePersonQuery } from "../../../hooks/use-candidate-person";
import { aiFilledFields } from "../../../lib/ai-call";
import { resolveMainInfo, type MainInfoValues } from "../../../lib/main-info";
import { AiFilledMarker } from "./ai-filled-marker";
import { PENCIL_CLASS } from "./application/application-edit-button";
import { CandidateMainInfoEditDialog } from "./candidate-main-info-edit-dialog";
import { CandidateRatingField } from "./candidate-rating-field";

/** The design's "no value" mark on this card — two dashes, not the em dash. */
const EMPTY = "--";

/** How long a revealed SSN stays on screen before it is masked again. */
const SSN_REVEAL_MS = 30_000;

/**
 * Which tab's rail the card sits in: Pipeline shows eight rows with a 132px
 * label column (Figma 5388:96705), Application fourteen with a 168px one
 * (Figma 5391:97932).
 */
export type CandidateMainInfoVariant = "pipeline" | "application";

interface RowContext {
  candidate: CandidateRead;
  info: MainInfoValues;
  /** The SSN row's value — the masked number with its reveal button. */
  ssn: ReactNode;
  /** The shown email / position is the one the case's AI call filled in (`ai_call.filled_fields`). */
  aiFilled: { email: boolean; position: boolean };
}

interface MainInfoRow {
  label: string;
  value: (context: RowContext) => ReactNode;
}

const text =
  (pick: (info: MainInfoValues) => string | null): MainInfoRow["value"] =>
  ({ info }) =>
    pick(info) || EMPTY;

/** A value with the "Filled by AI call" sparkle after it. */
const withAiMarker = (value: ReactNode, filled: boolean): ReactNode =>
  filled ? (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="min-w-0 truncate">{value}</span>
      <AiFilledMarker />
    </span>
  ) : (
    value
  );

const ROWS = {
  name: { label: "Name :", value: text((i) => i.name) },
  email: {
    label: "Email :",
    value: ({ info, aiFilled }) =>
      info.email
        ? withAiMarker(
            <a
              href={`mailto:${info.email}`}
              className="block truncate rounded-sm text-primary underline outline-none focus-visible:ring-2 focus-visible:ring-primary"
              title={info.email}
            >
              {info.email}
            </a>,
            aiFilled.email,
          )
        : EMPTY,
  },
  phone: { label: "Phone :", value: text((i) => i.phone) },
  phoneNumber: { label: "Phone number :", value: text((i) => i.phone) },
  secondaryPhone: { label: "Secondary phone :", value: text((i) => i.secondaryPhone) },
  emergencyPhone: { label: "Emergency contact phone :", value: text((i) => i.emergencyPhone) },
  position: {
    label: "Position :",
    value: ({ candidate, aiFilled }) =>
      candidate.position ? withAiMarker(candidate.position, aiFilled.position) : EMPTY,
  },
  rating: {
    label: "Rating :",
    // Set in place with `candidate:update` (the stars are a picker), read-only otherwise.
    value: ({ candidate }) => <CandidateRatingField candidate={candidate} empty={EMPTY} />,
  },
  ssn: { label: "SSN :", value: ({ ssn }) => ssn },
  middleName: { label: "Middle name :", value: text((i) => i.middleName) },
  dateOfBirth: { label: "Date of birth :", value: text((i) => i.dateOfBirth) },
  bestTimeToContact: { label: "Best time to contact :", value: text((i) => i.bestTime) },
  preferredContactMethod: {
    label: "Preferred contact method :",
    value: text((i) => i.contactPreference),
  },
  emergencyName: { label: "Emergency contact name :", value: text((i) => i.emergencyName) },
  emergencyRelationship: {
    label: "Emergency contact relationship :",
    value: text((i) => i.emergencyRelationship),
  },
} satisfies Record<string, MainInfoRow>;

const VARIANTS: Record<CandidateMainInfoVariant, { rows: MainInfoRow[]; labelClassName?: string }> =
  {
    pipeline: {
      rows: [
        ROWS.name,
        ROWS.email,
        ROWS.phone,
        ROWS.position,
        ROWS.ssn,
        ROWS.middleName,
        ROWS.dateOfBirth,
        ROWS.rating,
      ],
    },
    // The frame opens with Date of birth (a slip in Figma 5391:97931): contact first,
    // then how to reach them, identity, the recruiter's facts, the emergency contact.
    application: {
      rows: [
        ROWS.name,
        ROWS.email,
        ROWS.phoneNumber,
        ROWS.secondaryPhone,
        ROWS.preferredContactMethod,
        ROWS.bestTimeToContact,
        ROWS.middleName,
        ROWS.dateOfBirth,
        ROWS.ssn,
        ROWS.position,
        ROWS.rating,
        ROWS.emergencyName,
        ROWS.emergencyPhone,
        ROWS.emergencyRelationship,
      ],
      labelClassName: "w-42",
    },
  };

export interface CandidateMainInfoCardProps {
  candidate: CandidateRead;
  variant?: CandidateMainInfoVariant;
}

/**
 * "Main info" card of a tab's rail: label → value rows under the title and
 * its rule, 8px apart where the shared card defaults to 12px. Values come from
 * the person behind the case, the application and the candidate
 * (`resolveMainInfo` says which wins per row). The pencil (with `person:update`)
 * opens the edit dialog; the SSN row's eye (with `person:reveal_ssn`) shows the
 * full number for a moment. The date keeps the app-wide `formatDate` form
 * ("Mar 22, 1991"), not the numeric one the frames show — the user's call, 2026-10-19.
 */
export const CandidateMainInfoCard = React.memo(function CandidateMainInfoCard({
  candidate,
  variant = "pipeline",
}: CandidateMainInfoCardProps) {
  const { rows, labelClassName } = VARIANTS[variant];
  const canUpdatePerson = useCan(PERMISSIONS.PERSON_UPDATE);
  const canRevealSsn = useCan(PERMISSIONS.PERSON_REVEAL_SSN);
  const [editing, setEditing] = useState(false);

  const { data: hiringCase } = useCandidateHiringCaseQuery(candidate.uuid);
  const personUuid = hiringCase?.person_uuid ?? null;
  const { data: person = null } = useCandidatePersonQuery(personUuid);
  const { data: application = null } = useCandidateApplicationQuery(candidate.uuid);

  const info = useMemo(
    () => resolveMainInfo({ candidate, person, application }),
    [candidate, person, application],
  );

  // The call fills the case's own fields; the email row may show the person's
  // email instead, so it is marked only while it shows the case's.
  const aiFilled = useMemo(() => {
    const filled = aiFilledFields(hiringCase?.ai_call);
    const caseEmail = hiringCase?.email?.trim().toLowerCase();
    return {
      email: filled.has("email") && !!caseEmail && info.email?.toLowerCase() === caseEmail,
      position: filled.has("position"),
    };
  }, [hiringCase, info.email]);

  const ssn =
    canRevealSsn && personUuid && (person ? person.has_ssn : Boolean(info.ssn)) ? (
      // Keyed by person: a revealed number never carries over to another record.
      <SsnReveal key={personUuid} personUuid={personUuid} masked={info.ssn} />
    ) : (
      info.ssn || EMPTY
    );

  const edit =
    canUpdatePerson && person ? (
      <>
        <button
          type="button"
          aria-label="Edit main info"
          onClick={() => setEditing(true)}
          className={PENCIL_CLASS}
        >
          <IconEdit02 aria-hidden="true" />
        </button>
        {editing ? (
          <CandidateMainInfoEditDialog
            open={editing}
            onOpenChange={setEditing}
            caseUuid={candidate.uuid}
            person={person}
            application={application}
            shown={info}
          />
        ) : null}
      </>
    ) : null;

  return (
    <DetailSideCard title="Main info" action={edit} className="gap-2">
      {rows.map((row) => (
        <DetailSideCardRow key={row.label} label={row.label} labelClassName={labelClassName}>
          {row.value({ candidate, info, ssn, aiFilled })}
        </DetailSideCardRow>
      ))}
    </DetailSideCard>
  );
});

/**
 * The SSN with its eye: `POST …/persons/{uuid}/reveal-ssn` (audited server-side)
 * shows the full number in place for 30 seconds, then masks it again. The number
 * lives only in this component's state — never in the query cache, never stored.
 */
function SsnReveal({ personUuid, masked }: { personUuid: string; masked: string | null }) {
  const [revealed, setRevealed] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!revealed) return;
    const timer = window.setTimeout(() => setRevealed(null), SSN_REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [revealed]);

  const reveal = async () => {
    setLoading(true);
    try {
      const { ssn } = await hrHiringPeopleRevealSsn(personUuid);
      setRevealed(ssn);
    } catch (error) {
      logger.captureException(error, { source: "candidate-main-info/reveal-ssn" });
      showApiErrorToast(error, "Couldn't reveal the SSN");
    } finally {
      setLoading(false);
    }
  };

  const label = revealed ? "Hide SSN" : "Reveal SSN";

  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex min-w-0 items-center gap-1.5">
        {/* `ph-no-capture`: a revealed SSN must not reach a session recording. */}
        <span className="ph-no-capture truncate tabular-nums">{revealed ?? masked ?? EMPTY}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={label}
              aria-pressed={Boolean(revealed)}
              disabled={loading}
              onClick={revealed ? () => setRevealed(null) : reveal}
              className="flex shrink-0 rounded-sm text-label-secondary outline-none hover:text-label focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 [&_svg]:size-4"
            >
              {revealed ? <IconEyeOff aria-hidden="true" /> : <IconEye aria-hidden="true" />}
            </button>
          </TooltipTrigger>
          <TooltipContent>
            {revealed ? "Hide SSN" : "Show the full SSN — every view is recorded"}
          </TooltipContent>
        </Tooltip>
      </div>
      {revealed ? (
        <span className="text-xs/4 font-medium text-label-tertiary" role="status">
          This view is recorded · hides in 30 s
        </span>
      ) : null}
    </div>
  );
}
