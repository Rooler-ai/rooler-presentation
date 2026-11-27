"use client";
/**
 * Runs inside an embedded app page (an iframe on a slide). The deck drives the
 * real UI through it: a beat posts { deck: true, op, selector } and the page
 * clicks, hovers or scrolls exactly as a person would — Radix popovers, hover
 * cards and the grid's own animations then play for real.
 */
import { useEffect } from "react";

type Command =
  | { op: "click" | "hover" | "unhover" | "focus"; selector: string; index?: number }
  | { op: "scroll"; selector?: string; top?: number; left?: number; behavior?: ScrollBehavior }
  | { op: "class"; selector: string; add?: string; remove?: string }
  | { op: "keydown"; key: string }
  | { op: "clickText"; text: string; within?: string };

const pick = (selector: string, index = 0) =>
  (document.querySelectorAll<HTMLElement>(selector)[index] ?? null);

const pointer = (el: Element, type: string) =>
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: "mouse" }));

export function EmbedBridge() {
  useEffect(() => {
    if (window.parent === window) return;
    /** Runs a command; false when its target is not on the page yet. */
    const run = (cmd: Command): boolean => {
      if (cmd.op === "keydown") {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: cmd.key, bubbles: true }));
        return true;
      }
      if (cmd.op === "clickText") {
        const pool = document.querySelectorAll<HTMLElement>(cmd.within ?? "button, [role=tab], a");
        const hit = [...pool].find((el) => el.textContent?.trim().startsWith(cmd.text));
        if (!hit) return false;
        hit.click();
        return true;
      }
      if (cmd.op === "scroll") {
        const target = cmd.selector ? pick(cmd.selector) : document.scrollingElement;
        if (!target) return false;
        target.scrollTo({ top: cmd.top ?? 0, left: cmd.left ?? 0, behavior: cmd.behavior ?? "smooth" });
        return true;
      }
      if (!("selector" in cmd) || !cmd.selector) return true;
      const el = pick(cmd.selector, "index" in cmd ? cmd.index : 0);
      if (!el) return false;
      if (cmd.op === "class") {
        if (cmd.add) el.classList.add(...cmd.add.split(" "));
        if (cmd.remove) el.classList.remove(...cmd.remove.split(" "));
      } else if (cmd.op === "hover") {
        pointer(el, "pointerover"); pointer(el, "pointerenter"); pointer(el, "pointermove");
        el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
        el.dispatchEvent(new MouseEvent("mouseenter", { bubbles: false }));
      } else if (cmd.op === "unhover") {
        pointer(el, "pointerout"); pointer(el, "pointerleave");
        el.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
        el.dispatchEvent(new MouseEvent("mouseleave", { bubbles: false }));
      } else if (cmd.op === "focus") {
        el.focus();
      } else {
        el.click();
      }
      return true;
    };

    // Pages load their data after mount: retry a command until its target exists (≤ 10 s).
    const onMessage = (event: MessageEvent) => {
      const cmd = event.data as Command & { deck?: boolean };
      if (!cmd?.deck) return;
      let tries = 0;
      const attempt = () => {
        if (run(cmd) || ++tries > 40) return;
        setTimeout(attempt, 250);
      };
      attempt();
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ deckEmbed: "ready", path: location.pathname }, "*");
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return null;
}
