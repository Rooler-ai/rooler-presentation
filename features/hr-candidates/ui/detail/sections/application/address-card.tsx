"use client";

import React from "react";

import { arrangeFieldColumns } from "../../../../lib/application-sections";
import type { ApplicationAddressCardData } from "../../../../model/candidate-application";
import {
  ApplicationCard,
  ApplicationCardSkeleton,
  ApplicationFieldColumns,
} from "./application-card";

export interface AddressCardProps {
  /** The candidate's hiring case — the edit pencil needs it (left out without). */
  caseUuid?: string;
  address: ApplicationAddressCardData | null;
  /** The application holds address answers — without it an empty field reads "--". */
  answered: boolean;
  isLoading: boolean;
}

/** The frame's columns (5469:90999), by the server's field keys. */
const ADDRESS_LAYOUT = [["street", "state"], ["city", "zip"], ["years_at_address"]] as const;

/**
 * "Address" (Figma 5469:90993): Street and State; City and ZIP; Years at this
 * address — three columns of the application's address rows, labels and
 * values as the server prints them; with no application, the candidate
 * record's city and state (`candidateAddress`). Hidden when there is nothing
 * at all.
 */
export const AddressCard = React.memo(function AddressCard({
  caseUuid,
  address,
  answered,
  isLoading,
}: AddressCardProps) {
  if (isLoading) return <ApplicationCardSkeleton title="Address" />;
  if (!address) return null;

  return (
    <ApplicationCard
      title={address.label}
      editLabel="Edit address"
      editSection="address"
      caseUuid={caseUuid}
    >
      <ApplicationFieldColumns
        unanswered={!answered}
        columns={arrangeFieldColumns(address.fields, ADDRESS_LAYOUT)}
      />
    </ApplicationCard>
  );
});
