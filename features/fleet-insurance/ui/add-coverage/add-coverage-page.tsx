"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

import { ScopedLink, useScopedRouter } from "@/shared/ui";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";

import { INSURANCE_POLICIES_HREF, NEW_POLICY_HREF } from "../../lib/policies";
import { CertificateTab } from "./certificate-tab";

/**
 * Fleet › Insurance › Upload a certificate (ACORD 25): the certificate is read
 * and its coverage lines reviewed and saved onto policies, which the backend
 * finds or creates. Typing a policy in is Add policy, so the old `?mode=manual`
 * and the unreadable certificate's "enter it manually" both land there.
 */
export function AddCoveragePage() {
  const router = useScopedRouter();
  const manual = useSearchParams().get("mode") === "manual";

  useEffect(() => {
    if (manual) router.replace(NEW_POLICY_HREF);
  }, [manual, router]);

  if (manual) return null;

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col bg-surface md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="flex h-[54px] shrink-0 items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <ScopedLink href={INSURANCE_POLICIES_HREF} aria-label="Back to policies">
          <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
        </ScopedLink>
        <h1 className="text-xl leading-8 font-medium text-label">Upload a certificate</h1>
      </header>

      <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 pt-4">
        <div className="flex w-full max-w-[848px] flex-col">
          <CertificateTab
            backHref={INSURANCE_POLICIES_HREF}
            onEnterManually={() => router.push(NEW_POLICY_HREF)}
          />
        </div>
      </div>
    </div>
  );
}
