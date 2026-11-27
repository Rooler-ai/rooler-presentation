"use client";

/**
 * The composer's "+" (as in Claude's): add files, and the connected apps the
 * assistant may use in this conversation — one switch per app (`useConnectorSwitches`),
 * plus the way to the Integrations page to connect or manage them. The app list is
 * read only when the Connectors submenu opens.
 */
import { ScopedLink } from "@/shared/ui";
import { usePromptInputAttachments } from "@/shared/ui/components/ai-elements/prompt-input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Switch } from "@/shared/ui/components/switch";
import { IconAttachment01, IconGrid01, IconPlus, IconSettings01 } from "@/shared/ui/icons";
import { useChatConnectorList, useConnectorSwitches } from "../lib/use-chat-connectors";

const MENU = "rounded-2xl border-line bg-surface p-1 shadow-composer";
const ITEM = "gap-3 rounded-xl px-3 py-2 text-sm text-label";

function ConnectorsList({ conversationUuid }: { conversationUuid: string | null }) {
  const { connectors, isPending } = useChatConnectorList();
  const switches = useConnectorSwitches(conversationUuid);
  // App-relative: ScopedLink adds the organization and keeps the company selection.
  const integrationsHref = "/settings/integrations";

  return (
    <>
      <DropdownMenuItem asChild className={ITEM}>
        <ScopedLink href={integrationsHref}>
          <IconPlus className="size-4 text-label-secondary" />
          Add connector
        </ScopedLink>
      </DropdownMenuItem>
      <DropdownMenuItem asChild className={ITEM}>
        <ScopedLink href={integrationsHref}>
          <IconSettings01 className="size-4 text-label-secondary" />
          Manage connectors
        </ScopedLink>
      </DropdownMenuItem>
      <DropdownMenuSeparator className="bg-line" />
      <div className="max-h-64 overflow-y-auto">
        {isPending ? (
          <p className="px-3 py-2 text-sm text-label-tertiary">Loading…</p>
        ) : connectors.length === 0 ? (
          <p className="px-3 py-2 text-sm text-label-tertiary">No connected apps yet.</p>
        ) : (
          connectors.map((connector) => {
            const enabled = switches.isEnabled(connector.id);
            return (
              <DropdownMenuItem
                key={connector.id}
                role="menuitemcheckbox"
                aria-checked={enabled}
                // A switch, not a command: the menu stays open.
                onSelect={(event) => {
                  event.preventDefault();
                  switches.setEnabled(connector.id, !enabled);
                }}
                className={ITEM}
              >
                {connector.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- provider logos are remote catalogue URLs
                  <img src={connector.logoUrl} alt="" className="size-4 shrink-0 rounded-sm" />
                ) : (
                  <IconGrid01 className="size-4 shrink-0 text-label-secondary" />
                )}
                <span className="min-w-0 flex-1 truncate">{connector.name}</span>
                <Switch
                  checked={enabled}
                  tabIndex={-1}
                  aria-hidden
                  className="pointer-events-none"
                />
              </DropdownMenuItem>
            );
          })
        )}
      </div>
    </>
  );
}

export function ComposerPlusMenu({ conversationUuid }: { conversationUuid: string | null }) {
  const attachments = usePromptInputAttachments();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Add files and connectors"
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-label-secondary outline-none transition-colors hover:bg-surface-secondary hover:text-label focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-surface-secondary data-[state=open]:text-label"
        >
          <IconPlus className="size-5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" sideOffset={6} className={`min-w-56 ${MENU}`}>
        <DropdownMenuItem onSelect={() => attachments.openFileDialog()} className={ITEM}>
          <IconAttachment01 className="size-4 text-label-secondary" />
          Add files or photos
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className={ITEM}>
            <IconGrid01 className="size-4 text-label-secondary" />
            Connectors
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent sideOffset={8} className={`w-64 ${MENU}`}>
            <ConnectorsList conversationUuid={conversationUuid} />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
