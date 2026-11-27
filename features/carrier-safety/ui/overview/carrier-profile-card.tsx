"use client";

import type { ReactNode } from "react";

import type { CarrierProfileResponse } from "@/shared/api/generated/models";
import { IconArrowNarrowUpRight } from "@/shared/ui/icons";

import { DASH, formatDate } from "../../lib";
import { SourceCaption } from "../common";
import { addressLines, fleetSummary, formatPhone, isSameAddress } from "./overview-format";
import { Field } from "./overview-ui";

export interface CarrierProfileCardProps {
  /** §2 profile. `source: "fmcsa_qcmobile"` = a thinner profile (no phone, email, officers, cargo). */
  profile: CarrierProfileResponse;
}

const THIN_PROFILE_SOURCE = "fmcsa_qcmobile";

/**
 * Company / Address / Contact / Officers card under the header
 * (pics/safety/info.png second card). A `fmcsa_qcmobile` profile is too new
 * for FMCSA's daily census — it says so instead of showing empty contact
 * fields as missing. No Secretary of State.
 */
export function CarrierProfileCard({ profile }: CarrierProfileCardProps) {
  const carrier = profile.profile;
  const thin = profile.source === THIN_PROFILE_SOURCE;
  const physical = addressLines(carrier.physical_address);
  const mailing = addressLines(carrier.mailing_address);
  const mailingSame = isSameAddress(carrier.physical_address, carrier.mailing_address);
  const fleet = fleetSummary(carrier);
  const phone = formatPhone(carrier.phone);
  const cell = formatPhone(carrier.cell_phone);
  const fax = formatPhone(carrier.fax);
  const officers = carrier.officers ?? [];
  const cargo = carrier.cargo_carried ?? [];

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface px-6 py-5">
      {thin ? (
        <p className="rounded-lg bg-surface-secondary px-3 py-2 text-xs text-label-secondary">
          Registered after FMCSA&apos;s last daily census refresh — contact details, officers,
          mailing address, cargo and equipment fill in tomorrow.
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <Column title="Company">
          <Field label="Est.">{formatDate(carrier.added_on)}</Field>
          <Field label="MCS-150">{formatDate(carrier.mcs150_date)}</Field>
          {carrier.mcs150_mileage !== null && carrier.mcs150_mileage !== undefined ? (
            <Field label="Reported mileage">
              {carrier.mcs150_mileage.toLocaleString("en-US")} mi
              {carrier.mcs150_mileage_year ? ` (${carrier.mcs150_mileage_year})` : ""}
            </Field>
          ) : null}
          <Field label="Fleet">{fleet ?? DASH}</Field>
          {carrier.business_type ? (
            <Field label="Business type">{carrier.business_type}</Field>
          ) : null}
          {cargo.length > 0 ? <Field label="Cargo">{cargo.join(", ")}</Field> : null}
          {carrier.hazmat ? <Field label="Hazmat">Yes</Field> : null}
        </Column>

        <Column title="Address">
          <Field label="Physical">
            <Lines lines={physical} />
          </Field>
          <Field label="Mailing">
            {mailingSame ? "Same as physical" : <Lines lines={mailing} />}
          </Field>
        </Column>

        <Column title="Contact">
          <Field label="Phone">
            {phone ? <ExternalLink href={`tel:${phone.replace(/\D/g, "")}`} text={phone} /> : DASH}
          </Field>
          {cell ? (
            <Field label="Cell">
              <ExternalLink href={`tel:${cell.replace(/\D/g, "")}`} text={cell} />
            </Field>
          ) : null}
          {fax ? <Field label="Fax">{fax}</Field> : null}
          <Field label="Email">
            {carrier.email ? (
              <ExternalLink href={`mailto:${carrier.email}`} text={carrier.email} />
            ) : (
              DASH
            )}
          </Field>
        </Column>

        <Column title="Officers">
          {officers.length === 0 ? (
            <span className="text-sm text-label">{DASH}</span>
          ) : (
            officers.map((officer, index) => (
              <Field
                key={`${officer}-${index}`}
                label={index === 0 ? "Primary officer" : "Officer"}
              >
                {officer}
              </Field>
            ))
          )}
        </Column>
      </div>

      <SourceCaption source={profile.source} fetchedAt={profile.fetched_at} />
    </div>
  );
}

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="text-xs font-semibold tracking-wide text-label-secondary uppercase">
        {title}
      </h3>
      {children}
    </div>
  );
}

function Lines({ lines }: { lines: string[] }) {
  if (lines.length === 0) return <>{DASH}</>;
  return (
    <>
      {lines.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </>
  );
}

function ExternalLink({ href, text }: { href: string; text: string }) {
  return (
    <a href={href} className="inline-flex items-center gap-1 break-all text-label hover:underline">
      {text}
      <IconArrowNarrowUpRight className="size-3.5 shrink-0 text-label-tertiary" aria-hidden />
    </a>
  );
}
