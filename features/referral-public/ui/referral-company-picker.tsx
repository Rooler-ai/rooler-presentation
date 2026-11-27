"use client";

import Image from "next/image";

import type { PublicReferralCompany } from "../model/types";

/** "Which company?" — one row per company, each opening that company's Quick apply. */
export function ReferralCompanyPicker({
  companies,
  code,
}: {
  companies: PublicReferralCompany[];
  code: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-label-secondary">
        Which company do you want to apply to?
      </p>
      <div className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
        {companies.map((company) => (
          <a
            key={company.uuid}
            href={`/hiring/apply/${company.uuid}?ref=${encodeURIComponent(code)}`}
            className="flex items-center gap-3 bg-surface px-4 py-3 text-left transition-colors hover:bg-surface-secondary"
          >
            {company.logo_url ? (
              <Image
                src={company.logo_url}
                alt={company.name}
                width={36}
                height={36}
                className="size-9 shrink-0 rounded-lg object-contain"
                unoptimized
              />
            ) : (
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-secondary text-sm font-semibold text-label-tertiary">
                {company.name.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="min-w-0 truncate text-sm font-medium text-label">{company.name}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
