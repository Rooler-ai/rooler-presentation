"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type TargetAndTransition,
  type Variants,
} from "motion/react";

import { useIsMobile } from "@/shared/hooks/use-mobile";
import { SIDE_PANEL_SPRING } from "@/shared/ui/motion-presets";

import { useClaimFocus } from "../hooks/use-claim-focus";
import { useVisualViewportBox } from "../hooks/use-visual-viewport-box";
import {
  rememberReturnFocus,
  useSupportChatStore,
  type SupportChatView,
} from "../model/support-chat-store";
import { useSupportChatRealtime } from "../realtime/use-support-chat-realtime";
import { SupportConversations } from "./support-conversations";
import { SupportHome } from "./support-home";
import { SupportThread } from "./support-thread";

interface PanelMotion {
  initial: TargetAndTransition;
  exit: TargetAndTransition;
}

const SHOWN: TargetAndTransition = { opacity: 1, y: 0, scale: 1 };

/** Desktop: the panel pops out of its corner on a firm spring and leaves faster than it came. */
const POP: PanelMotion = {
  initial: { opacity: 0, y: 24, scale: 0.96 },
  exit: { opacity: 0, y: 16, scale: 0.97, transition: { duration: 0.15, ease: "easeIn" } },
};

/** Phone: the full-screen sheet rises from the bottom edge and drops back to it. */
const SHEET: PanelMotion = {
  initial: { opacity: 1, y: "100%", scale: 1 },
  exit: { opacity: 1, y: "100%", scale: 1, transition: { duration: 0.22, ease: "easeIn" } },
};

/** Reduced motion: a short fade — nothing travels. */
const FADE: PanelMotion = {
  initial: { opacity: 0, y: 0, scale: 1 },
  exit: { opacity: 0, y: 0, scale: 1, transition: { duration: 0.1 } },
};

/** The screens in the order they are entered: the home, the full list on it, a conversation on either. */
const SCREEN_DEPTH: Record<SupportChatView["kind"], number> = {
  home: 0,
  conversations: 1,
  thread: 2,
};

/**
 * One screen to the next as a push: `custom` is the direction (1 a screen
 * deeper, -1 back), read by the leaving screen too, so the two always move the
 * same way.
 */
const SCREEN_SLIDE: Variants = {
  enter: (direction: number) => ({ opacity: 0, x: 16 * direction }),
  shown: { opacity: 1, x: 0, transition: { duration: 0.18, ease: "easeOut" } },
  exit: (direction: number) => ({
    opacity: 0,
    x: -16 * direction,
    transition: { duration: 0.12, ease: "easeIn" },
  }),
};

const SCREEN_FADE: Variants = {
  enter: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: 0.1 } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
};

/** A field someone may be typing in — Esc there is theirs (clear, cancel), not the panel's. */
const isTypingTarget = (el: HTMLElement) =>
  el.isContentEditable || el.matches("input, textarea, select");

/**
 * A change of screen takes the control that was pressed away with its screen
 * ("Show all", a row, the back arrow), and the browser drops focus on <body>.
 * The panel picks it up, so Tab and Esc stay with the chat. Rendered after the
 * screen: one that focuses something of its own (the composer) has done so by
 * the time this runs.
 */
function KeepFocusInPanel({ panelRef }: { panelRef: RefObject<HTMLElement | null> }) {
  useEffect(() => {
    if (document.activeElement === document.body) panelRef.current?.focus({ preventScroll: true });
  }, [panelRef]);
  return null;
}

/**
 * The support chat: a messenger panel that rises from the bottom-right corner
 * when Help & Feedback › Support is clicked (`openSupportChat()`), and is not
 * on the page otherwise — no launcher of its own. Layered over Riley's
 * launcher (`z-40`) in the same corner; a full-screen sheet on a phone.
 * Esc closes it and focus returns to what opened it.
 */
export function SupportChatPanel() {
  const open = useSupportChatStore((s) => s.open);
  const view = useSupportChatStore((s) => s.view);
  const close = useSupportChatStore((s) => s.close);
  const reduceMotion = useReducedMotion();
  const isMobile = useIsMobile();
  const panelRef = useRef<HTMLDivElement>(null);

  useClaimFocus(panelRef, open, rememberReturnFocus);
  // Here, not in the open panel: a reply must reach the sidebar's badge while the chat is closed.
  useSupportChatRealtime();

  // One Esc closes one layer.
  useEffect(() => {
    if (!open) return;
    // Focus in the panel: the key is the panel's. Caught on the way down (window,
    // capture) and stopped there, so nothing under it — a page dialog, a page
    // shortcut — closes along with it.
    const onKeyDownCapture = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      if (!(event.target instanceof Node) || !panelRef.current?.contains(event.target)) return;
      event.stopPropagation();
      event.preventDefault();
      close();
    };
    // Focus elsewhere: the panel goes only when nothing else took the key (a dialog
    // on top answers first and marks it handled), and never from under someone's typing.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (event.target instanceof HTMLElement && isTypingTarget(event.target)) return;
      close();
    };
    window.addEventListener("keydown", onKeyDownCapture, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDownCapture, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  // The phone sheet keeps to what is in view while the on-screen keyboard is up.
  const keyboardBox = useVisualViewportBox(open && isMobile);
  const panelMotion = reduceMotion ? FADE : isMobile ? SHEET : POP;

  // Which way the screens move: forward onto a deeper one, back onto the one before.
  const depth = SCREEN_DEPTH[view.kind];
  const [travel, setTravel] = useState({ depth, direction: 1 });
  if (travel.depth !== depth) setTravel({ depth, direction: depth > travel.depth ? 1 : -1 });
  const direction = travel.direction;

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          ref={panelRef}
          key="support-chat"
          role="dialog"
          aria-modal="false"
          aria-label="Rooler Support"
          tabIndex={-1}
          initial={panelMotion.initial}
          animate={SHOWN}
          exit={panelMotion.exit}
          transition={
            reduceMotion
              ? { duration: 0.1 }
              : isMobile
                ? SIDE_PANEL_SPRING
                : { type: "spring", stiffness: 380, damping: 32 }
          }
          style={keyboardBox}
          // The sheet reaches the screen's edges; what is in it keeps clear of a notch at the side.
          className="fixed inset-0 z-50 flex origin-bottom-right flex-col overflow-hidden bg-surface outline-none max-md:pr-[env(safe-area-inset-right)] max-md:pl-[env(safe-area-inset-left)] md:inset-auto md:right-6 md:bottom-6 md:h-[min(700px,calc(100svh-48px))] md:w-100 md:rounded-3xl md:border md:border-line md:shadow-2xl"
        >
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              // Keyed on the screen, not the ticket: a first message moving onto its new
              // ticket must not slide the thread out and back in.
              key={view.kind}
              className="min-h-0 flex-1"
              custom={direction}
              variants={reduceMotion ? SCREEN_FADE : SCREEN_SLIDE}
              initial="enter"
              animate="shown"
              exit="exit"
            >
              {view.kind === "home" ? (
                <SupportHome scrollTop={view.scrollTop} />
              ) : view.kind === "conversations" ? (
                <SupportConversations scrollTop={view.scrollTop} />
              ) : (
                <SupportThread ticketId={view.ticketId} />
              )}
              <KeepFocusInPanel panelRef={panelRef} />
            </motion.div>
          </AnimatePresence>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
