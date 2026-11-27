"use client";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { IconChevronLeft, IconChevronRight, IconEdit02 } from "@/shared/ui/icons";

import {
  CLOSED_STAGE_KEY,
  stageSegmentTitle,
  type StageBarItem,
  type StageMove,
} from "../lib/stage-bar";

const moveLabel = (move: StageMove, fallback: string): string => {
  if (!move) return fallback;
  if (move.kind === "close") return "Close the claim";
  if (move.kind === "reopen") return "Reopen the claim";
  return `Move to ${move.stage.name}`;
};

/**
 * Depth of the chevron between a reached segment and the next, in px — the
 * same geometry as `WizardStepBar`, which this row can't use: it paints every
 * reached step solid, and a skipped stage must not look finished.
 */
const ARROW = 13;
/** The skipped segment's outline: an inner fill inset this far shows the rim. */
const RIM = 1.5;

const clipFor = (notch: boolean, arrow: boolean): string | undefined => {
  if (!notch && !arrow) return undefined;
  return `polygon(${[
    "0 0",
    ...(arrow
      ? [`calc(100% - ${ARROW}px) 0`, "100% 50%", `calc(100% - ${ARROW}px) 100%`]
      : ["100% 0", "100% 100%"]),
    "0 100%",
    ...(notch ? [`${ARROW}px 50%`] : []),
  ].join(", ")})`;
};

/**
 * The header's stage row (Figma 5832:88791): the claim's stages and Closed as
 * one chevron pill, centred, with ‹ / › on the right that move the claim a
 * stage back / forward (each asks first) and a labelled "Edit stages"
 * button (a bare ✎ there read as "edit the claim"). Done
 * and current stages are solid; a skipped one is outlined with "Skipped"
 * under its name (who, when and why on hover); a not-applicable one is
 * crossed out; stages ahead keep the pale tint. Pressing a stage opens its tasks.
 */
export function ClaimStageStepper({
  items,
  back,
  forward,
  canMove,
  onSelect,
  onMove,
  onEditStages,
}: {
  items: StageBarItem[];
  back: StageMove;
  forward: StageMove;
  /** claim:update — without it the arrows stay off. */
  canMove: boolean;
  onSelect: (key: string) => void;
  onMove: (move: NonNullable<StageMove>) => void;
  /** "Edit stages"; left out on a closed claim — the backend refuses edits until it reopens. */
  onEditStages?: () => void;
}) {
  const closedItem = items[items.length - 1];
  const currentKey =
    items.find((item) => item.state === "current")?.key ??
    (closedItem?.state === "done" ? CLOSED_STAGE_KEY : (items[0]?.key ?? ""));
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.key === currentKey),
  );
  const lastIndex = items.length - 1;

  return (
    <div className="grid shrink-0 grid-cols-[1fr_minmax(0,1125px)_1fr] items-center gap-2 bg-surface px-4 py-2.5">
      {/* Too narrow for every name, the pill scrolls rather than cutting them to "N…". */}
      <div className="col-start-2 min-w-0 overflow-x-auto">
        <ol
          aria-label="Claim stages"
          className="flex h-9 w-full min-w-max items-stretch gap-[2px] overflow-hidden rounded-full"
        >
          {items.map((item, index) => {
            const reached = index <= activeIndex;
            const hasArrow = reached && index < lastIndex;
            const hasNotch = index > 0 && index - 1 <= activeIndex;
            const clipPath = clipFor(hasNotch, hasArrow);
            const title = stageSegmentTitle(item);
            const skipped = item.state === "skipped";
            const notApplicable = item.state === "not_applicable";
            return (
              <li
                key={item.key}
                aria-current={index === activeIndex ? "step" : undefined}
                title={title}
                style={{ clipPath, marginRight: hasArrow ? -ARROW : undefined }}
                className={cn(
                  "relative flex min-w-0 flex-1 text-sm font-medium",
                  item.state === "done" || item.state === "current"
                    ? "bg-primary text-white"
                    : skipped
                      ? "bg-primary text-primary"
                      : notApplicable
                        ? "bg-surface-secondary text-label-tertiary"
                        : "bg-primary-disabled text-white",
                )}
              >
                {skipped ? (
                  // The outline: the fill inset by the rim, clipped the same way.
                  <span
                    aria-hidden
                    className="absolute bg-surface"
                    style={{ inset: RIM, clipPath }}
                  />
                ) : null}
                <button
                  type="button"
                  aria-label={title}
                  onClick={() => onSelect(item.key)}
                  // The clip-path would cut an outer ring: focus underlines the label.
                  className="relative flex size-full min-w-0 cursor-pointer flex-col items-center justify-center px-3.75 underline-offset-4 outline-none hover:underline focus-visible:underline"
                >
                  <span
                    className={cn("max-w-full truncate leading-4", notApplicable && "line-through")}
                  >
                    {item.name}
                  </span>
                  {skipped ? (
                    <span className="text-[11px] leading-3 text-label-secondary">Skipped</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      {canMove ? (
        <div className="flex justify-self-end gap-2">
          {onEditStages ? (
            <Button
              type="button"
              variant="outline"
              onClick={onEditStages}
              className="gap-1.5 rounded-xl border-line bg-surface px-3 text-sm font-medium text-label shadow-none"
            >
              <IconEdit02 className="size-4" />
              Edit stages
            </Button>
          ) : null}
          <ArrowButton
            icon={IconChevronLeft}
            label={moveLabel(back, "No stage before this one")}
            move={back}
            onMove={onMove}
          />
          <ArrowButton
            icon={IconChevronRight}
            label={moveLabel(forward, "No stage after this one")}
            move={forward}
            onMove={onMove}
          />
        </div>
      ) : null}
    </div>
  );
}

function ArrowButton({
  icon: Icon,
  label,
  move,
  onMove,
}: {
  icon: typeof IconChevronLeft;
  label: string;
  move: StageMove;
  onMove: (move: NonNullable<StageMove>) => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={label}
      title={label}
      disabled={!move}
      onClick={() => move && onMove(move)}
      className="rounded-xl border-line bg-surface text-label shadow-none"
    >
      <Icon className="size-5" />
    </Button>
  );
}
