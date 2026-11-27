import { IconBarChart03, IconFile06, IconSettings03, IconStar06 } from "@/shared/ui/icons";

/**
 * Inner tabs of the assistant pane: Assistant / Logs / Analysis / Advanced.
 *
 * `existingOnly` marks the ones that describe an assistant
 * the server already has — they're hidden while creating one, where there is
 * nothing yet to log, call or evaluate.
 */
export const WORKSPACE_TABS = [
  { id: "assistant", label: "Assistant", icon: IconStar06, existingOnly: false },
  { id: "logs", label: "Logs", icon: IconFile06, existingOnly: true },
  { id: "analysis", label: "Analysis", icon: IconBarChart03, existingOnly: false },
  { id: "advanced", label: "Advanced", icon: IconSettings03, existingOnly: false },
] as const;

export type WorkspaceTabId = (typeof WORKSPACE_TABS)[number]["id"];

export const DEFAULT_WORKSPACE_TAB: WorkspaceTabId = "assistant";

export function isWorkspaceTabId(value: string | null): value is WorkspaceTabId {
  return WORKSPACE_TABS.some((t) => t.id === value);
}

/** Creating an assistant shows only the tabs that can be filled in up front. */
export function workspaceTabsFor(isCreating: boolean) {
  return isCreating ? WORKSPACE_TABS.filter((t) => !t.existingOnly) : WORKSPACE_TABS;
}
