"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { motion, useAnimate, useReducedMotion, type Transition } from "motion/react";
import ReactMarkdown from "react-markdown";

import { useTypewriter } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { toRenderableMarkdownPrefix } from "@/shared/lib/partial-markdown";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconChevronDown, IconStar06 } from "@/shared/ui/icons";

export type AiInsightsCardProps = {
  /** Static copy — for callers with no summary endpoint behind them yet. */
  children?: ReactNode;
  /**
   * The briefing itself, as the `ai-summary` endpoints return it: plain text
   * that may carry markdown. Takes precedence over `children`.
   */
  markdown?: string | null;
  isLoading?: boolean;
  /**
   * The read failed. Worth its own face: the endpoint 502s when the model call
   * fails, and "we could not generate a briefing" is not "there is nothing to
   * say about this vehicle".
   */
  isError?: boolean;
  /**
   * Reveal the briefing word by word, as if it were being written. On by
   * default — the answer arrives in one response, but showing it in one frame
   * loses that it was just generated. Off shows it whole.
   *
   * Each briefing is revealed once per session: returning to the page, or
   * switching tabs and back, shows the cached text as it stands.
   */
  animate?: boolean;
  /**
   * Start open. Collapsed by default (Figma 3111:40370): the card shows two
   * lines of the briefing, cut with an ellipsis, and the chevron opens the rest.
   */
  defaultExpanded?: boolean;
};

/** The briefing's height while collapsed — two lines, the overflow cut with an ellipsis. */
const COLLAPSED_LINE_COUNT = 2;
const COLLAPSED_LINES = "line-clamp-2";
/** A soft, slightly bouncy spring: the fold and the chevron share it. */
const SPRING: Transition = { type: "spring", stiffness: 380, damping: 30, mass: 0.8 };
const NO_MOTION: Transition = { duration: 0 };

/**
 * The writing caret: drawn as `::after` on the last block the markdown produced,
 * so it sits at the end of the last line rather than on a line of its own.
 */
const CARET = [
  "[&>*:last-child]:after:ml-0.5 [&>*:last-child]:after:inline-block",
  "[&>*:last-child]:after:h-3.5 [&>*:last-child]:after:w-px",
  "[&>*:last-child]:after:animate-pulse [&>*:last-child]:after:bg-primary",
  "[&>*:last-child]:after:align-text-bottom [&>*:last-child]:after:content-['']",
].join(" ");

/**
 * "AI Insights" sidebar teaser (Figma 1402:104991): the framed callout with the
 * sparkle heading. Collapsible (Figma 3111:40370): the heading row is the
 * toggle, collapsed shows the first two lines of the briefing with an ellipsis.
 *
 * The body is markdown because the endpoint says so — rendered tight, since
 * this is a sidebar card and not an article: the model tends to answer in
 * short paragraphs and the odd bullet list, and anything larger would break the
 * card's rhythm.
 */
export function AiInsightsCard({
  children,
  markdown,
  isLoading = false,
  isError = false,
  animate = true,
  defaultExpanded = false,
}: AiInsightsCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  // The ellipsis needs `line-clamp`, which cannot animate: a toggle animates
  // the body's height between the two-line box and its full size, and the
  // clamp snaps on once a collapse has settled (and off before an expand).
  // Only a click animates — a page load, a tab return or the typewriter
  // filling the first lines draws the card at its natural height.
  const [clamped, setClamped] = useState(!defaultExpanded);
  const [fold, animateFold] = useAnimate<HTMLDivElement>();
  const bodyRef = useRef<HTMLDivElement>(null);
  const bodyId = useId();
  const transition = useReducedMotion() ? NO_MOTION : SPRING;

  const toggle = async () => {
    const box = fold.current;
    const inner = bodyRef.current;
    if (!box || !inner) {
      setClamped(expanded);
      setExpanded(!expanded);
      return;
    }
    const from = box.getBoundingClientRect().height;
    if (expanded) {
      setExpanded(false);
      // Two lines of the body's own leading — less when the body is shorter.
      const lineHeight =
        parseFloat(getComputedStyle(inner.firstElementChild ?? inner).lineHeight) || 20;
      const to = Math.min(from, lineHeight * COLLAPSED_LINE_COUNT);
      await animateFold(box, { height: [from, to] }, transition);
      // Clamp before the inline height goes, or the full text shows for a frame.
      flushSync(() => setClamped(true));
    } else {
      // Unclamp synchronously so the full height can be measured right away.
      flushSync(() => {
        setClamped(false);
        setExpanded(true);
      });
      const to = inner.getBoundingClientRect().height;
      await animateFold(box, { height: [from, to] }, transition);
    }
    // Back to the natural height: the content may change size afterwards.
    box.style.height = "";
  };

  // `once`: the reveal belongs to the briefing arriving, not to this card
  // mounting — coming back to the page shows the cached text as it stands.
  const { text: typed, isTyping } = useTypewriter(markdown, { enabled: animate, once: true });

  const body = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col gap-1.5 pt-1">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      );
    }
    if (isError) {
      return <p className="text-sm/5 font-medium text-label-tertiary">No briefing right now.</p>;
    }
    if (markdown?.trim()) {
      return (
        <>
          <div
            // Mid-reveal the text is a fragment; screen readers read the whole
            // briefing from the off-screen copy below instead of a moving one.
            aria-hidden={isTyping || undefined}
            className={cn(
              "text-sm/5 font-medium text-label [&_a]:text-primary [&_a]:underline [&_li]:list-disc [&_ol]:mt-1 [&_ol]:pl-4 [&_p+p]:mt-1.5 [&_strong]:font-semibold [&_ul]:mt-1 [&_ul]:pl-4",
              // The caret sits on the last line, which a clamped card may not show.
              isTyping && expanded && CARET,
              clamped && COLLAPSED_LINES,
            )}
          >
            <ReactMarkdown>{isTyping ? toRenderableMarkdownPrefix(typed) : markdown}</ReactMarkdown>
          </div>
          {isTyping ? <span className="sr-only">{markdown}</span> : null}
        </>
      );
    }
    if (markdown !== undefined) {
      // Asked for and answered empty — say so rather than showing a blank card.
      return <p className="text-sm/5 font-medium text-label-tertiary">Nothing to report yet.</p>;
    }
    return (
      <p className={cn("text-sm/5 font-medium text-label", clamped && COLLAPSED_LINES)}>
        {children}
      </p>
    );
  };

  return (
    <section className="bg-surface px-4 pt-3 pb-4">
      <div className="rounded-[14px] bg-primary/10 p-1.5">
        <div className="flex flex-col gap-0.5 rounded-xl border border-primary bg-surface px-3 pt-2 pb-3">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={bodyId}
            onClick={() => void toggle()}
            className="flex w-full items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="flex items-center gap-1.5">
              <IconStar06 className="size-4 text-primary" />
              <span className="text-sm/6 font-semibold text-primary">AI Insights...</span>
            </span>
            <motion.span
              aria-hidden="true"
              className="flex shrink-0"
              initial={false}
              animate={{ rotate: expanded ? 180 : 0 }}
              transition={transition}
            >
              <IconChevronDown className="size-4 text-primary" />
            </motion.span>
          </button>
          <div id={bodyId} ref={fold} className="overflow-hidden">
            {/* Never shorter than the collapsed box (two lines): the skeleton,
                the arriving briefing and the typewriter filling its first
                lines keep the card at one height instead of growing into it. */}
            <div ref={bodyRef} className="min-h-10">
              {body()}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
