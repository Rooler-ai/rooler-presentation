"use client";

import { createContext, useContext, useEffect, useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, MotionConfig, motion, type Transition } from "motion/react";

import { cn } from "@/shared/lib/cn";

/**
 * Morphing dialog (motion-primit
 * ives "linear modal" style): the trigger block
 * itself expands into the dialog via a shared `layoutId` and shrinks back into
 * place on close. Pass `borderRadius` via the `style` prop on both trigger and
 * content so motion can interpolate corners without distortion.
 * Controlled-only: pass `open`/`onOpenChange`.
 */

type MorphDialogContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  layoutId: string;
};

const MorphDialogContext = createContext<MorphDialogContextValue | null>(null);

const useMorphDialog = () => {
  const context = useContext(MorphDialogContext);
  if (!context) throw new Error("MorphDialog components must be used within <MorphDialog>");
  return context;
};

const DEFAULT_TRANSITION: Transition = { type: "spring", bounce: 0.05, duration: 0.35 };

function MorphDialog({
  open,
  onOpenChange,
  transition = DEFAULT_TRANSITION,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transition?: Transition;
  children: React.ReactNode;
}) {
  const layoutId = `morph-dialog-${useId()}`;
  const value = useMemo(
    () => ({ open, setOpen: onOpenChange, layoutId }),
    [open, onOpenChange, layoutId],
  );

  return (
    <MorphDialogContext.Provider value={value}>
      <MotionConfig transition={transition}>{children}</MotionConfig>
    </MorphDialogContext.Provider>
  );
}

function MorphDialogTrigger({
  children,
  className,
  innerClassName,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  /** Layout classes for the inner wrapper (flex, padding, …). */
  innerClassName?: string;
  style?: React.CSSProperties;
}) {
  const { open, setOpen, layoutId } = useMorphDialog();

  return (
    <motion.div
      layoutId={layoutId}
      onClick={() => setOpen(true)}
      className={cn("relative cursor-pointer overflow-hidden", className)}
      style={style}
      aria-haspopup="dialog"
      aria-expanded={open}
    >
      {/* `layout` counter-scales the interior while the box morphs, so text
          isn't stretched by the non-uniform width/height animation. */}
      <motion.div layout className={cn("h-full w-full", innerClassName)}>
        {children}
      </motion.div>
    </motion.div>
  );
}

function MorphDialogContainer({
  children,
  className,
  overlayClassName,
}: {
  children: React.ReactNode;
  /** Positions the content within the viewport (defaults to top-centered). */
  className?: string;
  overlayClassName?: string;
}) {
  const { open, setOpen } = useMorphDialog();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, setOpen]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence initial={false} mode="sync">
      {open && (
        <>
          <motion.div
            key="morph-dialog-backdrop"
            className={cn("fixed inset-0 z-50 bg-black/50", overlayClassName)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            key="morph-dialog-positioner"
            className={cn(
              "pointer-events-none fixed inset-0 z-50 flex items-start justify-center px-4 pt-24",
              className,
            )}
          >
            {children}
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * A nested shared element: give the same `id` to a block inside the trigger
 * and inside the content, and it morphs between the two in lockstep with the
 * container (like the title/image pairs in the linear-modal example). Without
 * this, inner content only crossfades and visually trails the box.
 */
function MorphDialogShared({
  id,
  children,
  className,
  innerClassName,
  style,
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
  /** Layout classes for the inner wrapper (flex, padding, …). */
  innerClassName?: string;
  style?: React.CSSProperties;
}) {
  const { layoutId } = useMorphDialog();

  return (
    <motion.div
      layoutId={`${layoutId}-${id}`}
      className={cn("overflow-hidden", className)}
      style={style}
    >
      {/* Same counter-scaling as Trigger/Content — without it the shared
          block's text is stretched by the non-uniform morph. */}
      <motion.div layout className={cn("h-full w-full", innerClassName)}>
        {children}
      </motion.div>
    </motion.div>
  );
}

function MorphDialogContent({
  children,
  className,
  innerClassName,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  /** Layout classes for the inner wrapper (flex, padding, …). */
  innerClassName?: string;
  style?: React.CSSProperties;
}) {
  const { layoutId } = useMorphDialog();

  return (
    <motion.div
      layoutId={layoutId}
      role="dialog"
      aria-modal="true"
      className={cn("pointer-events-auto overflow-hidden", className)}
      style={style}
    >
      {/* `layout` counter-scales the interior while the box morphs, so text
          isn't stretched by the non-uniform width/height animation. */}
      <motion.div layout className={cn("h-full w-full", innerClassName)}>
        {children}
      </motion.div>
    </motion.div>
  );
}

export {
  MorphDialog,
  MorphDialogTrigger,
  MorphDialogContainer,
  MorphDialogContent,
  MorphDialogShared,
};
