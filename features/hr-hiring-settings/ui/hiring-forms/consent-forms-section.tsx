"use client";

import { useState } from "react";

import type { ConsentTemplateRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconAlertTriangle, IconLock01 } from "@/shared/ui/icons";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import { useConsentTemplatesQuery } from "../../hooks/use-hiring-forms";
import { isConsentEditable } from "../../lib/hiring-forms";
import { ConsentTemplateEditDialog, ConsentTemplateViewDialog } from "./consent-template-dialogs";

const chipClass =
  "inline-flex h-6 items-center gap-1 rounded-[14px] px-2 text-xs leading-[18px] font-medium";

function ConsentTemplateRow({
  template,
  canEdit,
  onView,
  onEdit,
}: {
  template: ConsentTemplateRead;
  canEdit: boolean;
  onView: (template: ConsentTemplateRead) => void;
  onEdit: (template: ConsentTemplateRead) => void;
}) {
  const editable = isConsentEditable(template);
  return (
    <SettingRow
      label={template.title}
      description={
        template.published_at
          ? `Version ${template.version}`
          : `Version ${template.version} · built-in`
      }
      badge={
        template.is_default_draft ? (
          <span className={`${chipClass} bg-surface-secondary text-accent-orange`}>
            <IconAlertTriangle className="size-3" aria-hidden />
            Default draft — have it reviewed
          </span>
        ) : !editable ? (
          <span className={`${chipClass} bg-surface-secondary text-label-tertiary`}>
            <IconLock01 className="size-3" aria-hidden />
            FMCSA form, used word for word
          </span>
        ) : null
      }
      control={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-[10px] px-3"
            onClick={() => onView(template)}
          >
            View
          </Button>
          {canEdit && editable ? (
            <Button
              type="button"
              variant="outline"
              className="h-8 rounded-[10px] px-3"
              onClick={() => onEdit(template)}
            >
              Edit
            </Button>
          ) : null}
        </>
      }
    />
  );
}

/**
 * Consent forms (guide 03): the company's consent documents in packet order, each
 * with its version and a "Default draft" warning while the text is still the shipped
 * draft. View shows the text; Edit (`hiring_settings:update`, not the PSP) publishes
 * a new version. Company-wide — the same for every position type.
 */
export function ConsentFormsSection() {
  const canEdit = useCan(PERMISSIONS.HIRING_SETTINGS_UPDATE);
  const query = useConsentTemplatesQuery();
  const [viewing, setViewing] = useState<ConsentTemplateRead | null>(null);
  const [editing, setEditing] = useState<ConsentTemplateRead | null>(null);
  const drafts = (query.data ?? []).filter((template) => template.is_default_draft).length;

  return (
    <>
      <SettingsSection
        id="hiring-consent-forms"
        title="Consent forms"
        description={
          drafts > 0
            ? `The documents candidates sign before screening, in packet order. ${drafts} still ${drafts === 1 ? "uses" : "use"} the default draft text — have counsel review ${drafts === 1 ? "it" : "them"} before relying on ${drafts === 1 ? "it" : "them"}.`
            : "The documents candidates sign before screening, in packet order. Same for every position type."
        }
      >
        {query.isPending ? (
          <div className="flex flex-col gap-2 p-3" aria-busy>
            <Skeleton className="h-10 rounded-xl" />
            <Skeleton className="h-10 rounded-xl" />
            <Skeleton className="h-10 rounded-xl" />
          </div>
        ) : query.isError ? (
          <div className="p-3">
            <CompactErrorFallback
              message="Couldn't load the consent forms."
              onRetry={() => void query.refetch()}
            />
          </div>
        ) : query.data.length === 0 ? (
          <p className="px-3 py-2.5 text-sm text-label-secondary">No consent forms yet.</p>
        ) : (
          query.data.map((template) => (
            <ConsentTemplateRow
              key={template.doc_key}
              template={template}
              canEdit={canEdit}
              onView={setViewing}
              onEdit={setEditing}
            />
          ))
        )}
      </SettingsSection>

      <ConsentTemplateViewDialog
        template={viewing}
        onOpenChange={(open) => {
          if (!open) setViewing(null);
        }}
      />
      {canEdit ? (
        <ConsentTemplateEditDialog
          template={editing}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
        />
      ) : null}
    </>
  );
}
