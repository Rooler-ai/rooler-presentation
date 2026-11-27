"use client";

import { usePathname } from "next/navigation";

import { appRelativePathname } from "@/shared/tenancy";
import { PillTabs, useScopedRouter, type PillTabItem } from "@/shared/ui";

type SubmittedView = "packages" | "documents";

const HREF: Record<SubmittedView, string> = {
  packages: "/esign",
  documents: "/esign/documents",
};

const ITEMS: readonly PillTabItem<SubmittedView>[] = [
  { value: "packages", label: "Packages" },
  { value: "documents", label: "Documents" },
];

/**
 * Submitted's "Packages | Documents" switch (Figma 6431:114011, the TapBar at
 * 100px an item): what went out, as packages (`/esign`) or as their documents
 * (`/esign/documents`). Each view is its own route, so a link keeps it.
 */
export function SubmittedViewSwitch() {
  const pathname = appRelativePathname(usePathname());
  const router = useScopedRouter();
  const view: SubmittedView = pathname.startsWith(HREF.documents) ? "documents" : "packages";

  return (
    <PillTabs
      items={ITEMS}
      value={view}
      onChange={(next) => router.push(HREF[next])}
      itemClassName="w-[100px]"
      ariaLabel="Submitted"
    />
  );
}
