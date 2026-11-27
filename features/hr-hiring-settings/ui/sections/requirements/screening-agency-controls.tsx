"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/shared/ui/components/button";
import { IconEdit02, IconPlus } from "@/shared/ui/icons";
import { SettingRow } from "@/shared/ui/settings-page";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";

import { useScreeningAgenciesQuery } from "../../../hooks/use-screening-agencies";
import {
  SCREENING_AGENCY_COPY,
  SCREENING_AGENCY_SECTION_ID,
  type ScreeningAgencyRole,
} from "../../../model/screening-agencies";
import { ScreeningAgencyDialog } from "./screening-agency-dialog";

/**
 * A card's screening agency (MVR or Background check): the header's "Add contact"
 * while none is saved, the agency row with Edit once one is, and the dialog. The
 * agency saves on its own (`hiring_settings:update` = `canEdit`), so the row sits
 * outside the card's `FormFieldset` and a page Save in flight doesn't lock it.
 */
export const useScreeningAgencyControls = (
  role: ScreeningAgencyRole,
): { addAction: ReactNode; row: ReactNode; dialog: ReactNode } => {
  const canEdit = useCan(PERMISSIONS.HIRING_SETTINGS_UPDATE);
  const agencies = useScreeningAgenciesQuery();
  const agency = agencies.data?.[role];
  const [dialogOpen, setDialogOpen] = useState(false);

  const addAction =
    canEdit && agencies.isSuccess && !agency ? (
      <Button
        type="button"
        variant="outline"
        className="h-9 px-4 text-accent-blue"
        onClick={() => setDialogOpen(true)}
      >
        <IconPlus className="size-4" aria-hidden />
        Add contact
      </Button>
    ) : null;

  const row = agency ? (
    <SettingRow
      label="Screening agency"
      description={
        <>
          {[agency.name, agency.phone, agency.website].filter(Boolean).join(" · ")}
          <span className="block text-xs leading-[18px] text-label-tertiary">
            Same for every position type. Also on{" "}
            <ScopedLink
              href={`/company-settings/hiring-rules#${SCREENING_AGENCY_SECTION_ID.all}`}
              className="text-accent-blue hover:underline"
            >
              Hiring rules
            </ScopedLink>
            .
          </span>
        </>
      }
      control={
        canEdit ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 px-3"
            onClick={() => setDialogOpen(true)}
          >
            <IconEdit02 className="size-4" aria-hidden />
            Edit
          </Button>
        ) : null
      }
    />
  ) : agencies.isSuccess ? (
    <SettingRow
      label="Screening agency"
      description="Not set. Consent forms can't go out until it is: the form the candidate signs must name it."
    />
  ) : null;

  const dialog = canEdit ? (
    <ScreeningAgencyDialog
      role={role}
      open={dialogOpen}
      onOpenChange={setDialogOpen}
      agency={agency}
    />
  ) : null;

  return { addAction, row, dialog };
};

/**
 * One agency as a row of the Hiring rules page's Screening agencies card: its
 * name, what it is for, and Add / Edit.
 */
export function ScreeningAgencyRow({ role }: { role: ScreeningAgencyRole }) {
  const canEdit = useCan(PERMISSIONS.HIRING_SETTINGS_UPDATE);
  const agencies = useScreeningAgenciesQuery();
  const agency = agencies.data?.[role];
  const [dialogOpen, setDialogOpen] = useState(false);
  const copy = SCREENING_AGENCY_COPY[role];

  return (
    <>
      <SettingRow
        label={copy.title}
        description={
          <>
            {agency
              ? [agency.name, agency.phone, agency.website].filter(Boolean).join(" · ")
              : "Not set. Consent forms can't go out until it is."}
            <span className="block text-xs leading-[18px] text-label-tertiary">
              {copy.description}
            </span>
          </>
        }
        control={
          canEdit && agencies.isSuccess ? (
            <Button
              type="button"
              variant="outline"
              className={agency ? "h-8 px-3" : "h-8 px-3 text-accent-blue"}
              onClick={() => setDialogOpen(true)}
            >
              {agency ? (
                <IconEdit02 className="size-4" aria-hidden />
              ) : (
                <IconPlus className="size-4" aria-hidden />
              )}
              {agency ? "Edit" : "Add contact"}
            </Button>
          ) : null
        }
      />
      {canEdit ? (
        <ScreeningAgencyDialog
          role={role}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          agency={agency}
        />
      ) : null}
    </>
  );
}
