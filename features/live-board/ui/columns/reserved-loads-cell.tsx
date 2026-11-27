"use client";

import * as React from "react";
import { cn } from "@/shared/lib/cn";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { IconChevronDown } from "@/shared/ui/icons";
import type { Dispatch } from "../../model/dispatch";
import type { ColumnActions } from "./types";

interface ReservedLoadsCellProps {
  row: { original: Dispatch };
  actions: ColumnActions;
}

type ReservedLoad = Dispatch["reservedLoads"][number];

/** One reserved load as a chip — numbered while active, greyed while parked. */
function ReservedChip({
  load,
  position,
  onOpen,
  className,
}: {
  load: ReservedLoad;
  position: number | null;
  onOpen: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={load.onHold ? "On hold — parked while the driver is unavailable" : load.loadNumber}
      onClick={(event) => {
        event.stopPropagation();
        onOpen();
      }}
      className={cn(
        "inline-flex h-6 min-w-0 cursor-pointer items-center rounded-md border px-2 text-xs font-medium transition-colors duration-75",
        load.onHold
          ? "border-line bg-surface-secondary text-label-secondary hover:bg-surface-tertiary"
          : "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-400",
        className,
      )}
    >
      {position !== null ? <span className="mr-1 shrink-0 opacity-60">{position}.</span> : null}
      <span className="truncate">{load.loadNumber}</span>
    </button>
  );
}

/**
 * The driver's waiting queue, in promotion order (backend guarantees
 * earliest-first). Active reservations get a `1.`, `2.`, … prefix — index 0 is
 * what the promoter picks next. Parked (`on_hold`) loads render greyed and
 * unnumbered: the promoter skips them until the driver returns to an
 * available status.
 *
 * One line, whatever the queue's length: the head of the queue, then a `+N`
 * that opens the whole list. A wrapped run of chips used to stretch the row to
 * the queue's height (nine chips = a nine-line row).
 */
export const ReservedLoadsCell = ({ row, actions }: ReservedLoadsCellProps) => {
  const reservedLoads = row.original.reservedLoads || [];
  const [open, setOpen] = React.useState(false);

  // A parked load keeps its place in the queue but takes no number.
  let nextUp = 0;
  const positions = reservedLoads.map((load) => (load.onHold ? null : ++nextUp));

  if (reservedLoads.length === 0) return null;

  const [first, ...rest] = reservedLoads;
  const openLoad = (uuid: string) => {
    setOpen(false);
    actions.onOpenLoad(uuid);
  };

  return (
    <div className="flex min-w-0 items-center gap-1">
      <ReservedChip
        load={first!}
        position={positions[0] ?? null}
        onOpen={() => openLoad(first!.uuid)}
      />
      {rest.length > 0 ? (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Show all ${reservedLoads.length} reserved loads`}
              onClick={(event) => event.stopPropagation()}
              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-0.5 rounded-md border border-line bg-surface pr-1 pl-1.5 text-xs font-semibold text-label-secondary transition-colors duration-75 hover:bg-surface-secondary data-[state=open]:bg-surface-secondary"
            >
              +{rest.length}
              <IconChevronDown className="size-3.5" />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-auto max-w-72 min-w-44 p-1.5"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="px-1.5 pt-0.5 pb-1.5 text-xs font-medium text-label-tertiary">
              Reserved · {reservedLoads.length}
            </p>
            <div className="flex max-h-72 flex-col items-start gap-1 overflow-y-auto">
              {reservedLoads.map((load, index) => (
                <ReservedChip
                  key={load.uuid}
                  load={load}
                  position={positions[index] ?? null}
                  onOpen={() => openLoad(load.uuid)}
                  className="max-w-full"
                />
              ))}
            </div>
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  );
};
