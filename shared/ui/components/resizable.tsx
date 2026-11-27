"use client";

import { GripHorizontal } from "lucide-react";
import * as ResizablePrimitive from "react-resizable-panels";

import { cn } from "@/shared/lib/cn";

/**
 * react-resizable-panels v4: `orientation` (was `direction`), and sizes are
 * PIXELS when numeric — write percentages as strings (`defaultSize="55%"`).
 * The separator reports its OWN orientation, so the handle between vertically
 * stacked panels is `aria-orientation="horizontal"`.
 */
const ResizablePanelGroup = ({ className, ...props }: ResizablePrimitive.GroupProps) => (
  <ResizablePrimitive.Group className={cn("flex h-full w-full", className)} {...props} />
);

const ResizablePanel = ResizablePrimitive.Panel;

const ResizableHandle = ({
  withHandle,
  className,
  ...props
}: ResizablePrimitive.SeparatorProps & {
  withHandle?: boolean;
}) => (
  <ResizablePrimitive.Separator
    className={cn(
      "group relative !h-0 flex w-px items-center justify-center transition-colors duration-150 after:absolute after:inset-y-0 after:left-1/2 after:w-2 after:-translate-x-1/2 hover:bg-muted-foreground/25 data-[separator=active]:bg-muted-foreground/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:after:left-0 aria-[orientation=horizontal]:after:h-2 aria-[orientation=horizontal]:after:w-full aria-[orientation=horizontal]:after:-translate-y-1/2 aria-[orientation=horizontal]:after:translate-x-0 [&[aria-orientation=horizontal]>div]:rotate-90",
      " data-[separator=active]:[&>div]:bg-muted data-[separator=active]:[&>div]:text-foreground data-[separator=active]:[&>div]:shadow-md",
      className,
    )}
    {...props}
  >
    {withHandle ? (
      <div
        className={cn(
          "z-10 flex h-5 min-w-[3.25rem] shrink-0 items-center justify-center rounded-full border border-border/90 bg-background/95 px-2.5 shadow-sm ring-1 ring-border/40 transition-[color,box-shadow,background-color,border-color] duration-150",
          "text-muted-foreground group-hover:border-primary/45 group-hover:bg-muted group-hover:text-foreground group-hover:shadow-md group-hover:ring-primary/25",
        )}
      >
        <GripHorizontal aria-hidden className="pointer-events-none h-3.5 w-3.5 opacity-90" />
        <span className="sr-only">Resize panels</span>
      </div>
    ) : null}
  </ResizablePrimitive.Separator>
);

export { ResizablePanelGroup, ResizablePanel, ResizableHandle };
