import type { Metadata } from "next";

import { QuickApplyPage } from "@/features/hiring-public";

export const metadata: Metadata = {
  title: "Apply",
  // Carries ?src= / ?ref= tracking identifiers: keep it out of search indexes
  // and the URL out of the Referer, same as every other hiring-public page.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const firstParam = (value: string | string[] | undefined): string | null =>
  Array.isArray(value) ? (value[0] ?? null) : (value ?? null);

/**
 * Quick apply (`/hiring/apply/{company_uuid}?src=<slug>&ref=<code>&position=…`,
 * migration `0051_hiring_intake`): the short form a new driver fills from a
 * job post, an ad or a flyer QR. Opened directly from a tracked link, or
 * handed off to from a referral landing (`/r/{code}`) with `?ref=` kept.
 * No `withAuth()`.
 */
export default async function QuickApplyRoutePage({
  params,
  searchParams,
}: {
  params: Promise<{ companyUuid: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { companyUuid } = await params;
  const query = await searchParams;
  return (
    <QuickApplyPage
      companyUuid={companyUuid}
      src={firstParam(query.src)}
      referralCode={firstParam(query.ref)}
      position={firstParam(query.position)}
    />
  );
}
