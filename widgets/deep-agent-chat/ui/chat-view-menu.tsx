"use client";

/**
 * The chat's view menu: one icon button — the same glyph in every view — that
 * opens the three choices (`lib/chat-view.ts`). The panel's header and the
 * full page both carry it, so every view leads to the other two. Not rendered on
 * a phone, where the chat has one view.
 */
import type { ComponentType } from "react";

import { cn } from "@/shared/lib/cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconLayoutFloating, IconLayoutRight, IconMaximize01 } from "@/shared/ui/icons";

import { CHAT_VIEWS, type ChatView } from "../lib/chat-view";

const VIEW_OPTIONS: Record<
  ChatView,
  { label: string; icon: ComponentType<{ className?: string }> }
> = {
  sidebar: { label: "Sidebar", icon: IconLayoutRight },
  floating: { label: "Floating", icon: IconLayoutFloating },
  fullscreen: { label: "Fullscreen", icon: IconMaximize01 },
};

export function ChatViewMenu({
  view,
  onViewChange,
  className,
  iconClassName = "size-5",
}: {
  /** The view the chat is in now. */
  view: ChatView;
  onViewChange: (view: ChatView) => void;
  /** The trigger button's classes — each header styles its own buttons. */
  className?: string;
  iconClassName?: string;
}) {
  return (
    // Not modal: a modal menu locks the page under it (scroll lock, `aria-hidden` and
    // `pointer-events` over the whole document), and on a heavy page — the live board —
    // that re-style of everything costs several frames on open and again on close,
    // right when the change of view should be moving.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Chat view" title="Chat view" className={className}>
          <IconLayoutFloating className={iconClassName} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuRadioGroup
          value={view}
          onValueChange={(next) => onViewChange(next as ChatView)}
        >
          {CHAT_VIEWS.map((option) => {
            const { label, icon: Icon } = VIEW_OPTIONS[option];
            return (
              <DropdownMenuRadioItem key={option} value={option} className="cursor-pointer">
                <Icon
                  className={cn("size-4", option === view ? "text-label" : "text-label-secondary")}
                />
                {label}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
