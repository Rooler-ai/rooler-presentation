"use client";

import { useMe } from "@/entities/user";
import { cn } from "@/shared/lib/cn";
import { isSupportRateLimited } from "@/shared/lib/posthog";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  IconArrowNarrowUpRight,
  IconChevronRight,
  IconClock,
  IconFile06,
  IconRefreshCw,
  IconSend01,
} from "@/shared/ui/icons";
import { TruncatedText } from "@/shared/ui/truncated-text";

import { useScrollRestore } from "../hooks/use-scroll-restore";
import { useSupportSessionId, useSupportTickets } from "../hooks/use-support-chat";
import { useSupportConfig } from "../hooks/use-support-config";
import { homeTickets } from "../lib/home-tickets";
import { firstNameOf } from "../lib/support-format";
import { useSupportChatStore } from "../model/support-chat-store";
import type { SupportArticle } from "../model/support-config";
import { SupportCloseButton } from "./support-close-button";
import {
  supportRowChevronClass,
  supportRowClass,
  SupportTicketRow,
  SupportTicketRowSkeleton,
} from "./support-ticket-row";

/**
 * Rows of the conversations card before its list scrolls inside the card
 * ("Show all" opens them on the whole panel).
 */
const HOME_TICKETS = 2;

/** A card is a column: its heading and its foot stay put, the list between them scrolls. */
const cardClass = "flex flex-col rounded-2xl border border-line bg-surface shadow-sm";

/** The scrolling middle of a card. */
const cardListClass = "min-h-0 overflow-y-auto overscroll-contain";

/**
 * The chat's first screen. `scrollTop` is how far down the conversations card's
 * list stood when a conversation was opened from it — coming back lands on the
 * same rows.
 */
export function SupportHome({ scrollTop }: { scrollTop: number }) {
  const { user } = useMe();
  const firstName = firstNameOf(user?.full_name);
  const { content, isPending: contentPending } = useSupportConfig();

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* The home does not scroll: the two cards share what is left under the hero, and
          each list scrolls inside its own card. Only on a panel too short for the cards'
          minimums (a phone on its side) does the page scroll, as a last resort. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        {/* The coloured hero, as in a messenger's home. Should the page scroll after all,
            its first row — the greeting and the × — stays put, so the panel can always be
            closed; the cards below overlap its foot. */}
        <header className="sticky top-0 z-10 flex shrink-0 items-start justify-between gap-3 bg-primary px-6 pt-5 pb-1 text-primary-foreground max-md:pt-[max(1.25rem,env(safe-area-inset-top))]">
          <h2 className="min-w-0 text-2xl leading-tight font-semibold tracking-tight wrap-break-word">
            Hi{firstName ? ` ${firstName}` : " there"} 👋
          </h2>
          <SupportCloseButton tone="onPrimary" />
        </header>
        {/* One pixel under the sticky row, so no seam shows between the two fills. */}
        <div className="-mt-px shrink-0 bg-primary px-6 pt-px pb-16 text-primary-foreground">
          {/* Full strength: on the house blue even this is the pair's limit (4.2:1). */}
          <p className="text-[15px] text-primary-foreground">How can we help today?</p>
        </div>

        <div className="-mt-10 flex min-h-0 flex-1 flex-col gap-3 px-4">
          <ConversationsCard scrollTop={scrollTop} />
          {content.replyTime || content.hours ? (
            <ReplyTimeNote replyTime={content.replyTime} hours={content.hours} />
          ) : null}
          <ArticlesCard
            articles={content.articles}
            helpCenterUrl={content.helpCenterUrl}
            isPending={contentPending}
          />
          {/* The bottom padding (16px with the gap), as a box of its own: on that too-short
              panel the cards run past this column, and its padding would stay behind them. */}
          <div
            aria-hidden
            className="h-1 shrink-0 max-md:h-[max(0.25rem,calc(env(safe-area-inset-bottom)-0.75rem))]"
          />
        </div>
      </div>
    </div>
  );
}

function ConversationsCard({ scrollTop }: { scrollTop: number }) {
  const { data: tickets, isPending, error, refetch } = useSupportTickets({ poll: true });
  const showThread = useSupportChatStore((s) => s.showThread);
  const showConversations = useSupportChatStore((s) => s.showConversations);
  // Opened in the seconds before the SDK is up, there is nobody to write to yet.
  const connected = useSupportSessionId() !== null;

  const all = tickets ?? [];
  // The ones still going: a resolved conversation and one gone quiet for a week are
  // left to the full list — unless a reply in it is still unread.
  const list = homeTickets(all);
  // A refresh that fails keeps the list it already has — only a first load with
  // nothing to show is an error.
  const failed = Boolean(error) && !tickets;
  const scrolls = list.length > HOME_TICKETS;
  // Offered whenever the card does not show every conversation at a glance.
  const offersAll = scrolls || list.length < all.length;
  const listRef = useScrollRestore<HTMLDivElement>(scrollTop, list.length > 0);
  const open = (ticketId: string | null) => showThread(ticketId, listRef.current?.scrollTop ?? 0);

  return (
    <section
      // With rows to give up, the card gives way on a short panel — down to one row,
      // after the articles have given theirs. A card of one row or a line of text keeps
      // its size (a minimum would only stretch it).
      className={cn(cardClass, list.length > 1 || isPending ? "min-h-44 shrink" : "shrink-0")}
      aria-labelledby="support-conversations-title"
    >
      <div className="flex shrink-0 items-center justify-between px-4 pt-4 pb-2">
        <h3 id="support-conversations-title" className="text-sm font-semibold text-label">
          Your conversations
        </h3>
        {/* Every conversation on the whole panel — the resolved and the quiet ones too. */}
        {offersAll ? (
          <button
            type="button"
            onClick={showConversations}
            className="rounded text-xs font-medium text-link hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Show all ({all.length})
          </button>
        ) : null}
      </div>

      {/* Two rows and half of the third: a cut row says there is more to scroll to. */}
      <div ref={listRef} className={cn(cardListClass, "max-h-36.5")}>
        {isPending ? (
          <div className="space-y-1 px-2 pb-2">
            {[0, 1].map((i) => (
              <SupportTicketRowSkeleton key={i} />
            ))}
          </div>
        ) : failed ? (
          isSupportRateLimited(error) ? (
            // The list asks again on its own once the API's breather is over.
            <p className="px-4 pb-3 text-sm text-label-secondary">
              Support is busy right now — we&apos;ll try again in a moment.
            </p>
          ) : (
            <div className="flex items-center justify-between gap-3 px-4 pb-3 text-sm text-label-secondary">
              <span>Couldn&apos;t load your conversations.</span>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                <IconRefreshCw className="size-3.5" aria-hidden />
                Retry
              </Button>
            </div>
          )
        ) : all.length === 0 ? (
          <p className="px-4 pb-3 text-sm text-label-secondary">
            No conversations yet. Questions, bugs, ideas — we read everything.
          </p>
        ) : list.length === 0 ? (
          <p className="px-4 pb-3 text-sm text-label-secondary">
            No active conversations right now. Earlier ones are under Show all.
          </p>
        ) : (
          <ul className="px-2 pb-1">
            {list.map((ticket) => (
              <li key={ticket.id}>
                <SupportTicketRow ticket={ticket} onOpen={() => open(ticket.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Under a list that scrolls, a rule marks where the rows end. */}
      <div className={cn("shrink-0 p-3", scrolls ? "border-t border-line" : "pt-1")}>
        <Button
          className="h-11 w-full rounded-xl text-[15px]"
          disabled={!connected}
          onClick={() => open(null)}
        >
          Send us a message
          <IconSend01 className="size-4" aria-hidden />
        </Button>
      </div>
    </section>
  );
}

/**
 * What the team promises, between the conversations and the articles: the reply
 * time, with the support hours under it. Drawn only when the backend's config
 * says either — the chat makes no promise of its own.
 */
function ReplyTimeNote({ replyTime, hours }: { replyTime: string | null; hours: string | null }) {
  return (
    <div className="flex shrink-0 items-center gap-3 px-3 py-1">
      <span
        aria-hidden
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-green/15 text-accent-green"
      >
        <IconClock className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium wrap-break-word text-label">{replyTime ?? hours}</p>
        {replyTime && hours ? (
          <p className="text-xs wrap-break-word text-label-secondary">{hours}</p>
        ) : null}
      </div>
    </div>
  );
}

function ArticlesCard({
  articles,
  helpCenterUrl,
  isPending,
}: {
  articles: readonly SupportArticle[];
  helpCenterUrl: string;
  isPending: boolean;
}) {
  return (
    <section
      // The first to give way when the panel is short (`shrink-999` against the
      // conversations' 1): it takes what is left under them, down to one row, and its
      // list scrolls. A card of one article keeps its size.
      className={cn(
        cardClass,
        articles.length > 1 || isPending ? "min-h-42 shrink-999" : "shrink-0",
      )}
      aria-labelledby="support-articles-title"
    >
      <div className="shrink-0 px-4 pt-4 pb-1">
        <h3 id="support-articles-title" className="text-sm font-semibold text-label">
          Help articles
        </h3>
        <p className="mt-0.5 text-xs text-label-secondary">Quick answers from our docs</p>
      </div>
      <div className={cardListClass}>
        {isPending ? (
          <div className="space-y-1 px-2 py-1">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 px-2 py-2.5">
                <Skeleton className="size-8 rounded-lg" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        ) : articles.length > 0 ? (
          <ul className="px-2 py-1">
            {articles.map((article) => (
              <li key={`${article.href}|${article.title}`}>
                <a
                  href={article.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={supportRowClass}
                >
                  <span
                    aria-hidden
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-secondary text-label-secondary"
                  >
                    <IconFile06 className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <TruncatedText className="text-sm font-medium text-label">
                      {article.title}
                    </TruncatedText>
                    {article.description ? (
                      <TruncatedText lines={2} className="text-xs text-label-secondary">
                        {article.description}
                      </TruncatedText>
                    ) : null}
                  </span>
                  <IconChevronRight className={supportRowChevronClass} aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <a
        href={helpCenterUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex shrink-0 items-center justify-center gap-1.5 rounded-b-2xl border-t border-line px-4 py-3 text-sm font-medium text-link hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
      >
        Visit the Help Center
        <IconArrowNarrowUpRight className="size-4" aria-hidden />
      </a>
    </section>
  );
}
