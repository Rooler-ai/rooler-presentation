"use client";

import { useEffect } from "react";

import { FormFieldset } from "@/shared/ui/settings-page";
import { BackgroundBlock } from "./background-block";
import { HiringRequirementsBlock } from "./hiring-requirements-block";
import { MvrBlock } from "./mvr-block";
import { ClearinghouseBlock, PspBlock } from "./psp-clearinghouse-blocks";

/**
 * Hiring requirements + MVR + PSP report + Clearinghouse query + Background check
 * (Figma 5764:91726). Form: `rules.*` (guide 06). `rules.mvr_max_age_days` and
 * `rules.documents_expiring_soon_days` have no control in the design; they ride
 * the form unchanged (the max age shows in the MVR summary).
 */
export function RequirementsSection() {
  useScrollToSectionHash();
  return (
    <div className="flex flex-col gap-3">
      <FormFieldset className="gap-3 divide-y-0">
        <HiringRequirementsBlock />
      </FormFieldset>
      {/* MVR and Background check carry an agency (Add contact / Edit) that saves
          on its own — each block fences its own form rows. */}
      <MvrBlock />
      <FormFieldset className="gap-3 divide-y-0">
        <PspBlock />
        <ClearinghouseBlock />
      </FormFieldset>
      <BackgroundBlock />
    </div>
  );
}

/**
 * A link to `…/hiring-pipeline#hiring-requirements-mvr` lands on that card: the section renders only once the
 * settings load, after the browser's own jump to the hash has missed it.
 */
function useScrollToSectionHash() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id.startsWith("hiring-requirements-")) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "smooth" }),
    );
    return () => cancelAnimationFrame(frame);
  }, []);
}
