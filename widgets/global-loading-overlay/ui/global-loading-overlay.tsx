"use client";

import * as React from "react";
import { useMutationState } from "@tanstack/react-query";
import { motion, AnimatePresence } from "motion/react";
import { Ripple } from "@/shared/ui/components/magicui/ripple";
import { Spinner } from "@/shared/ui/components/spinner";
import { cn } from "@/shared/lib/cn";
import { CircleCheckIcon, CircleAlertIcon } from "lucide-react";

type MutationStatus = "pending" | "success" | "error" | "idle";

export const GlobalLoadingOverlay = () => {
  const mutations = useMutationState({
    filters: {
      predicate: (mutation) => {
        const key = mutation.options.mutationKey?.[0];
        // Sign-out only: an organization switch is a document navigation and
        // shows its own row spinner in the org switcher.
        return key === "logout";
      },
    },
    select: (mutation) => mutation.state.status as MutationStatus,
  });

  const status = mutations[mutations.length - 1];

  const [isVisible, setIsVisible] = React.useState(false);
  const [displayStatus, setDisplayStatus] = React.useState<MutationStatus | null>(null);

  React.useEffect(() => {
    if (status === "pending") {
      setIsVisible(true);
      setDisplayStatus("pending");
    } else if (status === "success") {
      setDisplayStatus("success");
      const timer = setTimeout(() => {
        setIsVisible(false);
      }, 800);
      return () => clearTimeout(timer);
    } else if (status === "error") {
      setDisplayStatus("error");
      const timer = setTimeout(() => {
        setIsVisible(false);
      }, 2500);
      return () => clearTimeout(timer);
    } else if (!status && !displayStatus) {
      setIsVisible(false);
    }
    return undefined;
  }, [status, displayStatus]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[9999] flex justify-center bg-background/5 backdrop-blur-[1px]"
        >
          <motion.div
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className={cn(
              "mt-6 relative flex flex-col items-center justify-center w-72 h-32 overflow-hidden rounded-3xl border bg-card/95 shadow-2xl backdrop-blur-xl",
            )}
          >
            <Ripple
              mainCircleSize={100}
              numCircles={4}
              mainCircleOpacity={0.08}
              className="opacity-40"
            />

            <div className="relative z-10 flex flex-col items-center gap-3">
              <div className="relative size-10 flex items-center justify-center">
                <AnimatePresence mode="wait">
                  {displayStatus === "pending" && (
                    <motion.div
                      key="pending"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 1.2 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Spinner className="size-7 text-primary" />
                    </motion.div>
                  )}

                  {displayStatus === "success" && (
                    <motion.div
                      key="success"
                      initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    >
                      <CircleCheckIcon size={28} className="text-emerald-500" />
                    </motion.div>
                  )}

                  {displayStatus === "error" && (
                    <motion.div
                      key="error"
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    >
                      <CircleAlertIcon size={28} className="text-red-500" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <AnimatePresence mode="wait">
                <motion.p
                  key={displayStatus || ""}
                  initial={{ y: 5, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -5, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="text-[13px] font-semibold text-foreground tracking-tight"
                >
                  {displayStatus === "pending" && "Logging out..."}
                  {displayStatus === "success" && "Logged Out"}
                  {displayStatus === "error" && "Logout Failed"}
                </motion.p>
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
