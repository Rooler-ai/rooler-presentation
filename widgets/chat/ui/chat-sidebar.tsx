"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Sheet, SheetTitle, SheetContent } from "@/shared/ui/components/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { Badge } from "@/shared/ui/components/badge";
import { INSTANT, SIDE_PANEL_SPRING } from "@/shared/ui";
import { IconMessageTextSquare } from "@/shared/ui/icons";
import { readJsonPreference, writeJsonPreference } from "@/shared/lib/json-preference";

const CHAT_SIDEBAR_STORAGE_KEY = "chat-sidebar:state";
const CHAT_SIDEBAR_WIDTH_STORAGE_KEY = "chat-sidebar:width";
const CHAT_SIDEBAR_WIDTH_DEFAULT = 512; // 32rem = 512px
const CHAT_SIDEBAR_WIDTH_MIN = 512; // 32rem = 512px (minimum width)
const CHAT_SIDEBAR_WIDTH_MAX = 800; // Maximum width
const CHAT_SIDEBAR_WIDTH_MOBILE = "100vw";
const CHAT_SIDEBAR_WIDTH_ICON = "3.5rem";
/** The same 3.5rem as a number, for width animation. */
const CHAT_SIDEBAR_WIDTH_ICON_PX = 56;
const CHAT_SIDEBAR_KEYBOARD_SHORTCUT = "m"; // Ctrl+M for messages

type ChatSidebarContext = {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleChatSidebar: () => void;
  sidebarWidth: number;
  setSidebarWidth: (width: number) => void;
};

const ChatSidebarContext = React.createContext<ChatSidebarContext | null>(null);

function useChatSidebar() {
  const context = React.useContext(ChatSidebarContext);
  if (!context) {
    throw new Error("useChatSidebar must be used within a ChatSidebarProvider.");
  }
  return context;
}

// Optional hook that doesn't throw - useful for components that may be outside provider
function useChatSidebarOptional() {
  return React.useContext(ChatSidebarContext);
}

function ChatSidebarProvider({
  defaultOpen = false,
  open: openProp,
  onOpenChange: setOpenProp,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();
  const [openMobile, setOpenMobile] = React.useState(false);

  // Initialize state from localStorage or use defaultOpen
  const [_open, _setOpen] = React.useState(() => {
    if (typeof window === "undefined") return defaultOpen;

    const stored = readJsonPreference(CHAT_SIDEBAR_STORAGE_KEY);
    return typeof stored === "boolean" ? stored : defaultOpen;
  });

  // Initialize sidebar width from localStorage
  const [sidebarWidth, _setSidebarWidth] = React.useState(() => {
    if (typeof window === "undefined") return CHAT_SIDEBAR_WIDTH_DEFAULT;

    // Stored as a bare number ("420"), which is JSON as it is.
    const stored = readJsonPreference(CHAT_SIDEBAR_WIDTH_STORAGE_KEY);
    const width = typeof stored === "number" ? Math.trunc(stored) : NaN;
    return width >= CHAT_SIDEBAR_WIDTH_MIN && width <= CHAT_SIDEBAR_WIDTH_MAX
      ? width
      : CHAT_SIDEBAR_WIDTH_DEFAULT;
  });

  const setSidebarWidth = React.useCallback((width: number) => {
    const clampedWidth = Math.max(CHAT_SIDEBAR_WIDTH_MIN, Math.min(CHAT_SIDEBAR_WIDTH_MAX, width));
    _setSidebarWidth(clampedWidth);

    writeJsonPreference(CHAT_SIDEBAR_WIDTH_STORAGE_KEY, clampedWidth);
  }, []);

  const open = openProp ?? _open;
  const setOpen = React.useCallback(
    (value: boolean | ((value: boolean) => boolean)) => {
      const openState = typeof value === "function" ? value(open) : value;
      if (setOpenProp) {
        setOpenProp(openState);
      } else {
        _setOpen(openState);
      }

      writeJsonPreference(CHAT_SIDEBAR_STORAGE_KEY, openState);
    },
    [setOpenProp, open],
  );

  const toggleChatSidebar = React.useCallback(() => {
    return isMobile ? setOpenMobile((open) => !open) : setOpen((open) => !open);
  }, [isMobile, setOpen, setOpenMobile]);

  // Keyboard shortcut: Ctrl+M / Cmd+M
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === CHAT_SIDEBAR_KEYBOARD_SHORTCUT && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggleChatSidebar();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleChatSidebar]);

  const state = open ? "expanded" : "collapsed";

  const contextValue = React.useMemo<ChatSidebarContext>(
    () => ({
      state,
      open,
      setOpen,
      isMobile,
      openMobile,
      setOpenMobile,
      toggleChatSidebar,
      sidebarWidth,
      setSidebarWidth,
    }),
    [
      state,
      open,
      setOpen,
      isMobile,
      openMobile,
      setOpenMobile,
      toggleChatSidebar,
      sidebarWidth,
      setSidebarWidth,
    ],
  );

  return (
    <ChatSidebarContext.Provider value={contextValue}>
      <TooltipProvider delayDuration={0}>
        <div
          style={
            {
              "--chat-sidebar-width": `${sidebarWidth}px`,
              "--chat-sidebar-width-icon": CHAT_SIDEBAR_WIDTH_ICON,
              ...style,
            } as React.CSSProperties
          }
          className={cn("contents", className)}
          {...props}
        >
          {children}
        </div>
      </TooltipProvider>
    </ChatSidebarContext.Provider>
  );
}

function ChatSidebar({
  collapsible = "offcanvas",
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  collapsible?: "offcanvas" | "icon" | "none";
}) {
  const { isMobile, state, openMobile, setOpenMobile, sidebarWidth, setSidebarWidth } =
    useChatSidebar();
  const [isResizing, setIsResizing] = React.useState(false);
  const reduceMotion = useReducedMotion();
  const collapsed = state === "collapsed";
  const collapsedWidth = collapsible === "icon" ? CHAT_SIDEBAR_WIDTH_ICON_PX : 0;
  const motionTransition = reduceMotion || isResizing ? INSTANT : SIDE_PANEL_SPRING;

  // Handle resize drag
  const handleMouseDown = React.useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setIsResizing(true);

      const startX = e.clientX;
      const startWidth = sidebarWidth;

      const handleMouseMove = (e: MouseEvent) => {
        // Sidebar is on the right, so dragging left increases width
        const delta = startX - e.clientX;
        const newWidth = startWidth + delta;
        setSidebarWidth(newWidth);
      };

      const handleMouseUp = () => {
        setIsResizing(false);
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "ew-resize";
      document.body.style.userSelect = "none";
    },
    [sidebarWidth, setSidebarWidth],
  );

  if (collapsible === "none") {
    return (
      <div
        className={cn(
          "flex h-full w-(--chat-sidebar-width) flex-col bg-sidebar text-sidebar-foreground",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  }

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile} {...props}>
        <SheetContent
          data-sidebar="chat-sidebar"
          data-mobile="true"
          className="w-(--chat-sidebar-width) bg-sidebar p-0 text-sidebar-foreground [&>button]:hidden"
          style={
            {
              "--chat-sidebar-width": CHAT_SIDEBAR_WIDTH_MOBILE,
            } as React.CSSProperties
          }
          side="right"
          sheetAccessibleTitle={false}
        >
          <SheetTitle className="hidden">Chat</SheetTitle>
          <div className="flex h-full w-full flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <div
      className="group peer text-sidebar-foreground hidden md:block"
      data-state={state}
      data-collapsible={state === "collapsed" ? collapsible : ""}
      data-variant="sidebar"
      data-side="right"
      style={
        {
          "--chat-sidebar-width": `${sidebarWidth}px`,
          "--chat-sidebar-width-icon": CHAT_SIDEBAR_WIDTH_ICON,
        } as React.CSSProperties
      }
    >
      {/* Spacer to push content. Open/close moves on the same spring as the AI chat's
          history panel (SIDE_PANEL_SPRING); a drag-resize follows the pointer 1:1. */}
      <motion.div
        className="relative h-svh bg-transparent"
        initial={false}
        animate={{ width: collapsed ? collapsedWidth : sidebarWidth }}
        transition={motionTransition}
      />

      {/* Fixed positioned sidebar — slides in from the right edge. */}
      <motion.div
        className={cn(
          "fixed inset-y-0 right-0 z-50 hidden h-svh md:flex",
          "border-l bg-sidebar",
          className,
        )}
        initial={false}
        animate={{
          width: collapsed && collapsible === "icon" ? CHAT_SIDEBAR_WIDTH_ICON_PX : sidebarWidth,
          x: collapsed && collapsible === "offcanvas" ? sidebarWidth : 0,
        }}
        transition={motionTransition}
        {...(props as React.ComponentProps<typeof motion.div>)}
      >
        {/* Resize handle */}
        <div
          onMouseDown={handleMouseDown}
          className={cn(
            // z-10: above the panel content, which otherwise covers the 4px strip.
            "absolute left-0 top-0 z-10 h-full w-1 cursor-ew-resize hover:bg-primary/20 transition-colors",
            isResizing && "bg-primary/30",
          )}
        />
        <div data-sidebar="chat-sidebar" className="flex h-full w-full flex-col overflow-hidden">
          {children}
        </div>
      </motion.div>
    </div>
  );
}

function ChatSidebarTrigger({
  className,
  onClick,
  showBadge = false,
  badgeCount = 0,
  ...props
}: React.ComponentProps<typeof Button> & {
  showBadge?: boolean;
  badgeCount?: number;
}) {
  const { toggleChatSidebar, state } = useChatSidebar();

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          data-sidebar="chat-trigger"
          variant="ghost"
          size="icon"
          className={cn(
            "relative cursor-pointer text-label hover:bg-transparent hover:text-label",
            className,
          )}
          onClick={(event) => {
            onClick?.(event);
            toggleChatSidebar();
          }}
          {...props}
        >
          <IconMessageTextSquare className="size-5" />
          {showBadge && badgeCount > 0 && (
            <Badge
              className="absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full px-1 font-mono text-[10px] tabular-nums"
              variant="destructive"
            >
              {badgeCount > 99 ? "99+" : badgeCount}
            </Badge>
          )}
          <span className="sr-only">Toggle Chat Sidebar</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent className="dark px-2 py-1 text-xs" side="bottom" showArrow={true}>
        {state === "collapsed" ? "Open Chat (Ctrl+M)" : "Close Chat (Ctrl+M)"}
      </TooltipContent>
    </Tooltip>
  );
}

function ChatSidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-sidebar="chat-header"
      className={cn("flex flex-col gap-2 p-4 border-b", className)}
      {...props}
    />
  );
}

function ChatSidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-sidebar="chat-content"
      className={cn("flex min-h-0 flex-1 flex-col overflow-auto scrollbar-hide", className)}
      {...props}
    />
  );
}

function ChatSidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-sidebar="chat-footer"
      className={cn("flex flex-col gap-2 p-4 border-t", className)}
      {...props}
    />
  );
}

export {
  ChatSidebar,
  ChatSidebarContent,
  ChatSidebarFooter,
  ChatSidebarHeader,
  ChatSidebarProvider,
  ChatSidebarTrigger,
  useChatSidebar,
  useChatSidebarOptional,
};
