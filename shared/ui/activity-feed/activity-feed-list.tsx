import { cn } from "@/shared/lib/cn";

import type { ActivityFeedItem, ActivityFeedTone } from "./types";

/** The glyph's colour by state: primary, green once done, orange when it needs someone. */
export const ACTIVITY_FEED_TONE_CLASS: Record<ActivityFeedTone, string> = {
  neutral: "text-primary",
  done: "text-accent-green",
  attention: "text-accent-orange",
};

/**
 * The feed itself (Figma 5469:91923): a 32px glyph rail joined by 1px lines
 * beside one card per entry, in the order given (newest first by convention).
 */
export function ActivityFeedList({ items }: { items: readonly ActivityFeedItem[] }) {
  return (
    <ol className="flex flex-col">
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <li key={item.key} className={cn("flex gap-2", !last && "pb-2")}>
            <div className="flex w-8 shrink-0 flex-col items-center gap-1.5 self-stretch">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card">
                <item.icon
                  className={cn("size-4", ACTIVITY_FEED_TONE_CLASS[item.tone])}
                  aria-hidden="true"
                />
                <span className="sr-only">{item.iconLabel}</span>
              </span>
              {!last ? <span className="w-px flex-1 bg-line" aria-hidden="true" /> : null}
            </div>
            <div className="min-w-0 flex-1">{item.content}</div>
          </li>
        );
      })}
    </ol>
  );
}
