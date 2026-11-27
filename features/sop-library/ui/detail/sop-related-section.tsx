"use client";

import { useState } from "react";

import { sopLinkTargetLabel, type SopDetail } from "@/entities/sop";
import { ReportingBoundary, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconEdit02, IconLink03 } from "@/shared/ui/icons";

import { SOP_RELATED_ANCHOR, sopLinkHref, sopLinkText } from "../../lib";
import { EditSopLinksDialog } from "./edit-sop-links-dialog";

/**
 * "Related", under the attachments on the Read tab (backend handoff 22,
 * "Links"; white rows on the tab's grey): what the SOP links to — training lessons, PTI / onboarding /
 * offboarding / e-sign templates, binder document types, regulations and
 * other SOPs — with its type beside each. A target with a page in Rooler
 * opens it. Editors edit the whole list (`PUT …/links`, up to 50).
 */
export function SopRelatedSection({ sop }: { sop: SopDetail }) {
  const links = sop.links ?? [];
  const editable = sop.can_edit && sop.status !== "retired";
  const [editing, setEditing] = useState(false);

  if (links.length === 0 && !editable) return null;

  return (
    <section aria-labelledby={SOP_RELATED_ANCHOR} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id={SOP_RELATED_ANCHOR} className="scroll-mt-6 text-lg/6 font-semibold text-label">
          Related
        </h2>
        {editable ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 gap-1.5 rounded-[10px] border-line bg-surface px-3 shadow-none"
            onClick={() => setEditing(true)}
          >
            <IconEdit02 className="size-4" aria-hidden />
            Edit
          </Button>
        ) : null}
      </div>
      {links.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-surface">
          {links.map((link, index) => {
            const href = sopLinkHref(link);
            const text = sopLinkText(link);
            return (
              <li
                key={`${link.target_type}:${link.target_uuid ?? link.ref ?? index}`}
                className="flex items-center gap-2.5 px-3 py-2 text-sm"
              >
                <IconLink03 className="size-4 shrink-0 text-label-tertiary" aria-hidden />
                {href ? (
                  <ScopedLink
                    href={href}
                    className="min-w-0 flex-1 truncate font-medium text-label underline-offset-4 hover:text-primary hover:underline"
                  >
                    {text}
                  </ScopedLink>
                ) : (
                  <span className="min-w-0 flex-1 truncate font-medium text-label">{text}</span>
                )}
                <span className="shrink-0 text-xs text-label-secondary">
                  {sopLinkTargetLabel(link.target_type)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-label-tertiary">Nothing linked yet.</p>
      )}
      {editing ? (
        <ReportingBoundary name="sop-edit-links">
          <EditSopLinksDialog
            sop={sop}
            open
            onOpenChange={(open) => {
              if (!open) setEditing(false);
            }}
          />
        </ReportingBoundary>
      ) : null}
    </section>
  );
}
