"use client";

import { useFormContext, useWatch } from "react-hook-form";

import { TemplateAnnouncementCard } from "@/entities/announcement";
import { cn } from "@/shared/lib/cn";
import { useOrg } from "@/shared/tenancy";

import type { AnnouncementFormValues } from "../model/announcement-form";
import { templateFromForm } from "../model/announcement-form";
import { placementLabel } from "../model/labels";
import { findTemplateKind, type TemplateKind } from "../model/template-catalog";

/** The live containers' shadows (`features/announcements` draws the same), so the preview matches. */
const CARD_SHADOW = "shadow-[0_1px_0_rgb(0_0_0/0.03),0_24px_48px_-20px_rgb(0_0_0/0.28)]";
const MODAL_SHADOW = "shadow-[0_32px_80px_-24px_rgb(0_0_0/0.45)]";

const POSITION: Record<string, string> = {
  banner: "items-start justify-center",
  corner: "items-end justify-end",
  modal: "items-center justify-center",
};

/**
 * What the reader will see, drawn by the reader's own card
 * (`TemplateAnnouncementCard preview` — every button, nothing fires) in a
 * miniature of the app area at the placement's spot. Empty texts show their
 * placeholder so the layout reads before anything is typed.
 */
export function AnnouncementPreview({ kinds }: { kinds: readonly TemplateKind[] }) {
  const { control } = useFormContext<AnnouncementFormValues>();
  const values = useWatch({ control }) as AnnouncementFormValues;
  const organizationName = useOrg().name;
  const kind = findTemplateKind(kinds, values.template_key);
  const placement = values.placement;

  if (!kind || !placement) {
    return (
      <p className="rounded-2xl border border-line bg-surface-secondary p-6 text-center text-sm leading-5 text-label-secondary">
        Pick a template and where it shows to see the preview.
      </p>
    );
  }

  const template = templateFromForm(values, kind);
  if (!template.title) template.title = "Your title";

  return (
    <section aria-label="Preview" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base leading-6 font-medium text-label">Preview</h2>
        <span className="text-xs leading-[18px] text-label-secondary">
          {placementLabel(placement)} · as your people see it
        </span>
      </div>
      <div
        className={cn(
          "relative flex min-h-[360px] overflow-hidden rounded-2xl border border-line bg-surface-secondary p-4",
          POSITION[placement],
          placement === "modal" && "bg-label/20",
        )}
      >
        <TemplateAnnouncementCard
          template={template}
          placement={placement}
          authorName={organizationName || null}
          requiresAcknowledgement={values.requires_acknowledgement}
          preview
          className={placement === "modal" ? MODAL_SHADOW : CARD_SHADOW}
        />
      </div>
    </section>
  );
}
