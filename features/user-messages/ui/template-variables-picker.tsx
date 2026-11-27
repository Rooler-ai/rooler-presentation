"use client";

import { Badge } from "@/shared/ui/components/badge";
import { IconDotsGrid } from "@/shared/ui/icons";
import { SettingsSection } from "@/shared/ui/settings-page";

import type { TemplateVariablesCatalog } from "../lib/template-variables";

/** MIME the badges write and the editor's textarea reads back on drop. */
export const VARIABLE_DRAG_TYPE = "text/plain";

interface TemplateVariablesPickerProps {
  catalog: TemplateVariablesCatalog;
  /** Click-to-insert — the keyboard-reachable path; dragging is the shortcut. */
  onInsert: (name: string) => void;
  /** Dragging only makes sense while the content field accepts input. */
  enabled: boolean;
}

/**
 * The whitelist as draggable chips.
 *
 * Every name comes from `/variables/available` — never a hardcoded list. The
 * server validates the saved template against the same whitelist, so a stale
 * FE copy would offer variables that then 400. An unreadable payload yields an
 * empty catalog and this card does not render at all.
 *
 * Both interactions are wired on purpose: drag reads well and matches how this
 * screen used to work, but it is unusable by keyboard, so every chip is also a
 * button that inserts at the caret.
 */
export function TemplateVariablesPicker({
  catalog,
  onInsert,
  enabled,
}: TemplateVariablesPickerProps) {
  if (catalog.isEmpty) return null;

  return (
    <SettingsSection
      id="user-message-variables"
      title="Available variables"
      description="Drag one into the content area, or click to insert it at the cursor."
    >
      <div className="space-y-4 p-3">
        {catalog.groups.map((group) => (
          <div key={group.label} className="space-y-2">
            <p className="text-xs font-semibold text-label-secondary">{group.label}</p>
            <div className="flex flex-wrap gap-2">
              {group.variables.map((name) => (
                <Badge
                  key={name}
                  asChild
                  variant="outline"
                  className="gap-2 px-3 py-2 hover:bg-surface-secondary"
                >
                  <button
                    type="button"
                    disabled={!enabled}
                    draggable={enabled}
                    onDragStart={(event) =>
                      event.dataTransfer.setData(VARIABLE_DRAG_TYPE, `{{${name}}}`)
                    }
                    onClick={() => onInsert(name)}
                    title={`Insert {{${name}}}`}
                    className="cursor-move font-mono disabled:cursor-default disabled:opacity-50"
                  >
                    <IconDotsGrid className="size-3" aria-hidden />
                    {name}
                  </button>
                </Badge>
              ))}
            </div>
          </div>
        ))}

        {catalog.filters.length ? (
          <div className="space-y-2 border-t border-line pt-4">
            <p className="text-xs font-semibold text-label-secondary">
              Filters — write them as {`{{value|filter}}`}
            </p>
            <div className="flex flex-wrap gap-2">
              {catalog.filters.map((filter) => (
                <Badge
                  key={filter.name}
                  variant="outline"
                  title={filter.description ?? undefined}
                  className="px-3 py-2 font-mono text-label-secondary"
                >
                  {filter.name}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </SettingsSection>
  );
}
