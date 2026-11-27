"use client";

import { useId } from "react";

import type { ExternalSettingsRead } from "@/shared/api/generated/models";
import { Switch } from "@/shared/ui/components/switch";
import { HintTooltip } from "@/shared/ui/hint-tooltip";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { FormFieldset, SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import { useUpdateExternalSettings } from "../../hooks/use-external-settings";
import { externalAreaRows, toggleDisabledArea, type ExternalAreaRow } from "../../model/settings";
import { TOOLS_REFRESH_HINT } from "./hint-tooltip";

/**
 * One area toggle. Its own mutation instance: a second click while this area's
 * save is in flight is ignored. The new list is built from the cached read,
 * which already carries any other area's optimistic change, so two different
 * areas toggled back to back both reach the PUT.
 */
function AreaRow({
  area,
  disabledAreas,
  rowId,
}: {
  area: ExternalAreaRow;
  disabledAreas: readonly string[] | undefined;
  rowId: string;
}) {
  const update = useUpdateExternalSettings();
  const switchId = `${rowId}-${area.key}`;

  return (
    <SettingRow
      label={area.label}
      htmlFor={switchId}
      description={
        area.description ? (
          <Tooltip>
            <TooltipTrigger asChild>
              {/* A span, not a button, so the tooltip still opens while the fieldset is disabled. */}
              <span tabIndex={0} className="line-clamp-2 outline-none">
                {area.description}
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-80">{area.description}</TooltipContent>
          </Tooltip>
        ) : undefined
      }
      control={
        <Switch
          id={switchId}
          checked={area.allowed}
          onCheckedChange={(allowed) => {
            if (update.isPending) return;
            update.mutate({
              disabled_areas: toggleDisabledArea(disabledAreas, area.key, allowed),
            });
          }}
        />
      }
    />
  );
}

/** Spec §3.1 F — one toggle per `available_areas` item; ON = allowed. */
export function AreasSection({ settings }: { settings: ExternalSettingsRead }) {
  const rowId = useId();
  const rows = externalAreaRows(settings);

  return (
    <SettingsSection
      id="external-assistants-areas"
      title={
        <span className="inline-flex items-center gap-1.5">
          Areas ChatGPT and Claude can use
          <HintTooltip text={TOOLS_REFRESH_HINT} />
        </span>
      }
    >
      <FormFieldset disabled={!settings.enabled}>
        {rows.map((area) => (
          <AreaRow
            key={area.key}
            area={area}
            disabledAreas={settings.disabled_areas}
            rowId={rowId}
          />
        ))}
      </FormFieldset>
      <p className="px-3 py-2.5 text-xs leading-[18px] text-label-secondary">
        People still only see what their own role allows.
      </p>
    </SettingsSection>
  );
}
