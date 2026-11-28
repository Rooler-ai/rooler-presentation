import type { Metadata } from "next";

import { ConsentPacketPage } from "@/features/hiring-public";

export const metadata: Metadata = {
  title: "Consent forms",
  // The token in the path is the candidate's credential: keep the page out of
  // search indexes and the URL out of the Referer sent to the PDF hosts.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * Candidate consent forms, opened from the link the recruiter sends
 * (`{HIRING_PUBLIC_BASE_URL}/hiring/consents/{token}`). No `withAuth()`.
 */
export default async function ConsentFormsPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ConsentPacketPage token={token} />;
}
