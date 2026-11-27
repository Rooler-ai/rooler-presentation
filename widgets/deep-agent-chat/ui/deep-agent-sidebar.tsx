"use client";

/**
 * The panel shell for the deep-agent chat. It has two views on a desktop
 * (`lib/chat-view.ts`): docked at the right edge, where it pushes the page, and
 * a small floating window in the bottom-right corner, over the page. Both are
 * ONE box whose edges, width and corner radius are animated — so opening,
 * closing and changing the view while open are the same motion, and the change
 * of view is a morph. The third view, fullscreen, is the page
 * (`/{org}/assistant`): the provider sends the person there and brings them back.
 *
 * Modeled on `widgets/chat/ui/chat-sidebar.tsx` (same Sheet on a phone, same
 * resize), but its own provider/storage keys/shortcut: sharing
 * `ChatSidebarProvider` would mean opening one panel toggles both (same
 * open state) and collides Ctrl+M with "messages" — deep-agent isn't the
 * second consumer that would justify lifting a shared shell yet
 * (`shared-building-blocks.md`'s `AgentWorkspace` note is about the rail/pane
 * shell, a different pattern).
 */
import * as React from "react";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import { useSupportChatOpen } from "@/features/support-chat";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { cn } from "@/shared/lib/cn";
import { Sheet, SheetTitle, SheetContent } from "@/shared/ui/components/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { RileyMark } from "@/shared/ui/icons";
import { INSTANT, SIDE_PANEL_SPRING } from "@/shared/ui/motion-presets";
import { useScopedRouter } from "@/shared/ui/use-scoped-router";
import { ASSISTANT_CONVERSATION_PARAM, isAssistantPagePath } from "../lib/assistant-page-href";
import { isApplePlatform, isRileyShortcut, rileyShortcutLabel } from "../lib/riley-shortcut";
import {
  CHAT_VIEW_STORAGE_KEY,
  appRelativePath,
  panelBox,
  parseChatView,
  type ChatView,
  type PanelView,
} from "../lib/chat-view";

const STORAGE_KEY = "deep-agent-sidebar:state";
const WIDTH_STORAGE_KEY = "deep-agent-sidebar:width";
const WIDTH_DEFAULT = 480;
const WIDTH_MIN = 420;
const WIDTH_MAX = 800;
const WIDTH_MOBILE = "100vw";
/** One breath of the launcher's halo. */
const HALO_SECONDS = 8;
/**
 * The spacer that pushes the page aside: short and linear, as the app's other
 * side panels move theirs. It re-flows the page on every frame it runs, and
 * everything on the page that watches its own size re-lays itself each time —
 * on the panel's long spring a recharts chart restarted its entry animation
 * frame after frame until React stopped it ("Maximum update depth exceeded").
 */
const SPACER_TWEEN = { duration: 0.2, ease: "linear" } as const;
/** The launcher's own moves: one smooth ease, no bounce. */
const LAUNCHER_EASE = { duration: 0.25, ease: [0.25, 0.1, 0.25, 1] } as const;

type DeepAgentSidebarContext = {
  open: boolean;
  setOpen: (open: boolean | ((open: boolean) => boolean)) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggle: () => void;
  sidebarWidth: number;
  setSidebarWidth: (width: number) => void;
  /** The view the person picked last — where the launcher opens the chat. */
  view: ChatView;
  /** The view the panel itself is in (the last one that was not fullscreen). */
  panelView: PanelView;
  /**
   * Show the chat in this view and remember it. `fullscreen` closes the panel and
   * opens the page on the panel's thread; a panel view picked on the page opens the
   * panel on `conversationUuid` (the page's thread) and returns to the page the
   * person came from.
   */
  showIn: (view: ChatView, conversationUuid?: string | null) => void;
  /** The thread open in the panel — carried to the page and back. */
  conversationUuid: string | null;
  setConversationUuid: (uuid: string | null) => void;
};

const DeepAgentSidebarContext = React.createContext<DeepAgentSidebarContext | null>(null);

function useDeepAgentSidebar() {
  const context = React.useContext(DeepAgentSidebarContext);
  if (!context) {
    throw new Error("useDeepAgentSidebar must be used within a DeepAgentProvider.");
  }
  return context;
}

function DeepAgentSidebarProvider({
  defaultOpen = false,
  /**
   * Bind ⌘I / Ctrl+I (`lib/riley-shortcut`). The provider mounts even where
   * `<DeepAgentInterface />` is parked behind a flag, so the host turns the
   * hotkey off there — otherwise the chord silently flips (and persists) a
   * panel nothing can show, and takes ⌘I from people who can't see Riley.
   */
  enableShortcut = true,
  children,
}: {
  defaultOpen?: boolean;
  enableShortcut?: boolean;
  children: React.ReactNode;
}) {
  const isMobile = useIsMobile();
  const canChat = useCan(PERMISSIONS.AI_CHAT);
  const [openMobile, setOpenMobile] = React.useState(false);

  const [open, _setOpen] = React.useState(() => {
    if (typeof window === "undefined") return defaultOpen;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored !== null ? (JSON.parse(stored) as boolean) : defaultOpen;
    } catch {
      return defaultOpen;
    }
  });

  const [sidebarWidth, _setSidebarWidth] = React.useState(() => {
    if (typeof window === "undefined") return WIDTH_DEFAULT;
    try {
      const stored = localStorage.getItem(WIDTH_STORAGE_KEY);
      const width = stored ? parseInt(stored, 10) : NaN;
      return !isNaN(width) && width >= WIDTH_MIN && width <= WIDTH_MAX ? width : WIDTH_DEFAULT;
    } catch {
      return WIDTH_DEFAULT;
    }
  });

  const [view, _setView] = React.useState<ChatView>(() => {
    if (typeof window === "undefined") return "sidebar";
    try {
      return parseChatView(localStorage.getItem(CHAT_VIEW_STORAGE_KEY));
    } catch {
      return "sidebar";
    }
  });
  const [panelView, setPanelView] = React.useState<PanelView>(() =>
    view === "fullscreen" ? "sidebar" : view,
  );
  const [conversationUuid, setConversationUuid] = React.useState<string | null>(null);

  // Where to go back to when the chat leaves fullscreen: the last page that was
  // not the chat itself.
  const router = useScopedRouter();
  const pathname = usePathname();
  const onAssistantPage = isAssistantPagePath(pathname);
  const returnPath = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (pathname === null || onAssistantPage) return;
    returnPath.current = appRelativePath(pathname, window.location.search);
  });

  const setSidebarWidth = React.useCallback((width: number) => {
    const clamped = Math.max(WIDTH_MIN, Math.min(WIDTH_MAX, width));
    _setSidebarWidth(clamped);
    try {
      localStorage.setItem(WIDTH_STORAGE_KEY, String(clamped));
    } catch {
      // best-effort persistence
    }
  }, []);

  const setOpen = React.useCallback((value: boolean | ((open: boolean) => boolean)) => {
    _setOpen((prev) => {
      const next = typeof value === "function" ? value(prev) : value;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // best-effort persistence
      }
      return next;
    });
  }, []);

  const showIn = React.useCallback(
    (next: ChatView, conversation?: string | null) => {
      _setView(next);
      try {
        localStorage.setItem(CHAT_VIEW_STORAGE_KEY, next);
      } catch {
        // best-effort persistence
      }
      if (next === "fullscreen") {
        setOpen(false);
        if (onAssistantPage) return;
        const thread = conversation === undefined ? conversationUuid : conversation;
        const query = thread
          ? `?${new URLSearchParams({ [ASSISTANT_CONVERSATION_PARAM]: thread })}`
          : "";
        router.push(`/assistant${query}`);
        return;
      }
      setPanelView(next);
      if (conversation !== undefined) setConversationUuid(conversation);
      setOpen(true);
      if (onAssistantPage) router.push(returnPath.current ?? "/");
    },
    [conversationUuid, onAssistantPage, router, setOpen],
  );

  const toggle = React.useCallback(() => {
    if (isMobile) setOpenMobile((prev) => !prev);
    // The launcher of someone who works with the chat as a page opens the page.
    else if (view === "fullscreen" && !open) showIn("fullscreen");
    else setOpen((prev) => !prev);
  }, [isMobile, open, setOpen, showIn, view]);

  React.useEffect(() => {
    // No `ai:chat` — no hotkey either; the launcher and panel are gone too.
    if (!canChat || !enableShortcut) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isRileyShortcut(event)) {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggle, canChat, enableShortcut]);

  const contextValue = React.useMemo<DeepAgentSidebarContext>(
    () => ({
      open,
      setOpen,
      isMobile,
      openMobile,
      setOpenMobile,
      toggle,
      sidebarWidth,
      setSidebarWidth,
      view,
      panelView,
      showIn,
      conversationUuid,
      setConversationUuid,
    }),
    [
      open,
      setOpen,
      isMobile,
      openMobile,
      setSidebarWidth,
      sidebarWidth,
      toggle,
      view,
      panelView,
      showIn,
      conversationUuid,
    ],
  );

  return (
    <DeepAgentSidebarContext.Provider value={contextValue}>
      <TooltipProvider delayDuration={0}>{children}</TooltipProvider>
    </DeepAgentSidebarContext.Provider>
  );
}

function DeepAgentSidebar({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const { isMobile, open, openMobile, setOpenMobile, sidebarWidth, setSidebarWidth, panelView } =
    useDeepAgentSidebar();
  const canChat = useCan(PERMISSIONS.AI_CHAT);
  const [isResizing, setIsResizing] = React.useState(false);
  const reduceMotion = useReducedMotion();
  const viewportHeight = useViewportHeight();
  // A change of view swaps the layout at once, so it arrives under a short fade.
  const fade = useAnimationControls();
  const shownView = React.useRef(panelView);
  React.useLayoutEffect(() => {
    if (shownView.current === panelView) return;
    shownView.current = panelView;
    if (reduceMotion) return;
    fade.set({ opacity: 0 });
    void fade.start({ opacity: 1, transition: { duration: 0.2, delay: 0.12 } });
  }, [panelView, reduceMotion, fade]);

  const handleMouseDown = React.useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault();
      setIsResizing(true);
      const startX = event.clientX;
      const startWidth = sidebarWidth;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        setSidebarWidth(startWidth + (startX - moveEvent.clientX));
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

  // The open flag persists in localStorage, so the panel must self-gate — the
  // hidden launcher alone would not stop a previously-opened panel from mounting.
  if (!canChat) return null;

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent
          className="w-(--deep-agent-width) bg-surface p-0 text-label [&>button]:hidden"
          style={{ "--deep-agent-width": WIDTH_MOBILE } as React.CSSProperties}
          side="right"
          sheetAccessibleTitle={false}
        >
          <SheetTitle className="hidden">Deep agent</SheetTitle>
          <div className="flex h-full w-full flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    );
  }

  const docked = panelView === "sidebar";
  // A drag follows the pointer; otherwise every move is the side panels' spring.
  const transition = reduceMotion || isResizing ? INSTANT : SIDE_PANEL_SPRING;
  const box = panelBox({ view: panelView, open, sidebarWidth, viewportHeight });
  // The content is laid out ONCE, at the size the box is heading to (less the
  // box's border), and pinned to the bottom-right corner; the box travels over it
  // as a window. Resizing the content with the box instead re-flows the whole
  // thread — and re-renders everything that watches its size — on every frame.
  const contentSize = {
    width: box.width - (docked ? 1 : 2),
    height: viewportHeight - box.top - box.bottom - (docked ? 0 : 2),
  };

  return (
    <div className="hidden md:block" data-state={open ? "expanded" : "collapsed"}>
      {/*
        Spacer — same mechanic as shared/ui/components/sidebar.tsx's `Sidebar`
        (and widgets/chat's ChatSidebar): a normal-flow div that actually
        occupies width in SidebarProvider's flex row, so SidebarInset (the
        page content) shrinks to make room — real push, not an overlay
        floating on top of the page. Only the docked view takes room: the
        floating window lies over the page, so its spacer is closed. It moves
        on the box's own transition, so the page and the panel travel together.
      */}
      <motion.div
        className="relative h-svh bg-transparent"
        initial={false}
        animate={{ width: open && docked ? sidebarWidth : 0 }}
        transition={reduceMotion || isResizing ? INSTANT : SPACER_TWEEN}
      />
      {/* The box (`panelBox`): both views, open and closed, are targets of one animation. */}
      <motion.div
        className={cn(
          "fixed z-40 hidden origin-bottom-right overflow-hidden bg-surface md:flex",
          docked ? "border-l border-line" : "border border-line shadow-xl",
          !open && "pointer-events-none",
          className,
        )}
        initial={false}
        animate={box}
        transition={transition}
      >
        {docked && (
          <div
            onMouseDown={handleMouseDown}
            className={cn(
              "absolute left-0 top-0 z-20 h-full w-1 cursor-ew-resize transition-colors hover:bg-primary/20",
              isResizing && "bg-primary/30",
            )}
          />
        )}
        {/* Closed, it is still mounted (the thread keeps its place) — `inert` keeps
            the keyboard and screen readers out of what cannot be seen. */}
        <motion.div
          className="absolute right-0 bottom-0 flex flex-col overflow-hidden"
          style={contentSize}
          animate={fade}
          inert={!open}
        >
          {children}
        </motion.div>
      </motion.div>
    </div>
  );
}

/** The viewport's height in px, kept current — the floating window is sized against it. */
function useViewportHeight() {
  const [height, setHeight] = React.useState(() =>
    typeof window === "undefined" ? 0 : window.innerHeight,
  );
  React.useEffect(() => {
    const onResize = () => setHeight(window.innerHeight);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return height;
}

/**
 * Bottom-right floating launcher — always mounted (not tucked in the
 * topbar), same `useDeepAgentSidebar()` toggle either way. A rounded square in
 * Riley's brand pair (charcoal on lime) with the Riley mark, on a soft halo of
 * its own lime that breathes slowly behind it; pointing at it opens it into a wider tile that says "Ask Riley", with a
 * tooltip naming the shortcut (⌘I on a Mac, Ctrl+I elsewhere). Still for
 * people who ask for reduced motion. Hidden while the support chat is up in the same
 * corner (it covers the launcher), and while the panel is open — closing
 * happens via the ordinary close button in the panel's own header
 * (`deep-agent-interface.tsx`), not by this button morphing into one.
 */
function DeepAgentFloatingButton({
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof motion.button>,
  "children" | "onClick" | "whileHover" | "whileTap" | "whileFocus" | "variants" | "initial"
>) {
  const { toggle, open, isMobile, openMobile } = useDeepAgentSidebar();
  const canChat = useCan(PERMISSIONS.AI_CHAT);
  const reduceMotion = useReducedMotion();
  // The support chat rises in this same corner and covers the launcher: tucked away,
  // it is not a button the keyboard can reach behind a panel.
  const supportChatOpen = useSupportChatOpen();
  const isOpen = (isMobile ? openMobile : open) || supportChatOpen;
  // Read on hover only (the tooltip renders client-side), so no SSR mismatch.
  const shortcutLabel = rileyShortcutLabel(
    isApplePlatform(typeof navigator === "undefined" ? undefined : navigator),
  );

  if (!canChat) return null;

  return (
    <AnimatePresence>
      {isOpen ? null : (
        // Fades up into its corner; tucks back down as the panel takes over.
        <motion.div
          key="launcher"
          className={cn("fixed right-6 bottom-6 z-40", className)}
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          transition={LAUNCHER_EASE}
        >
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-[14px] bg-riley opacity-55 blur-sm"
            animate={reduceMotion ? undefined : { opacity: [0.35, 0.6, 0.35] }}
            transition={{ duration: HALO_SECONDS, repeat: Infinity, ease: "easeInOut" }}
          />
          {/* A 44px rounded square at rest, so it covers as little of the page as it can;
              pointing at it (or focusing it) opens it into the wider tile that
              says what it is, on one smooth ease. */}
          <Tooltip>
            <TooltipTrigger asChild>
              <motion.button
                type="button"
                aria-label="Open AI chat"
                aria-keyshortcuts="Meta+I Control+I"
                className="relative flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-[14px] bg-riley px-3 text-sm font-medium text-riley-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                initial="rest"
                whileHover="open"
                whileFocus="open"
                whileTap="press"
                variants={{ rest: { scale: 1 }, open: { scale: 1 }, press: { scale: 0.97 } }}
                transition={LAUNCHER_EASE}
                onClick={toggle}
                {...props}
              >
                <RileyMark className="w-[20px]" />
                <motion.span
                  className="overflow-hidden whitespace-nowrap"
                  variants={{ rest: { width: 0, opacity: 0 }, open: { width: "auto", opacity: 1 } }}
                  transition={reduceMotion ? { duration: 0 } : LAUNCHER_EASE}
                >
                  <span className="pr-1 pl-2">Ask Riley</span>
                </motion.span>
              </motion.button>
            </TooltipTrigger>
            <TooltipContent
              side="top"
              className="dark flex items-center gap-1.5 px-2 py-1 text-xs"
              showArrow
            >
              Open Riley
              <kbd className="rounded-[4px] border border-current/30 px-1 font-sans text-[11px] leading-4 font-medium opacity-80">
                {shortcutLabel}
              </kbd>
            </TooltipContent>
          </Tooltip>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export { DeepAgentFloatingButton, DeepAgentSidebarProvider, DeepAgentSidebar, useDeepAgentSidebar };
