import type { Metadata } from "next";

import { ApplicationPage } from "@/features/hiring-public";

export const metadata: Metadata = {
  title: "Driver application",
  // The token in the path is the driver's credential: keep the page out of
  // search indexes and the URL out of the Referer.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * The driver application, opened from the link the recruiter sends
 * (`{HIRING_PUBLIC_BASE_URL}/hiring/applications/{token}`). No `withAuth()`.
 */
export default async function DriverApplicationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ApplicationPage token={token} />;
}
