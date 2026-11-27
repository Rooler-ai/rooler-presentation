"use client";

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Download, CheckCircle2, AlertCircle, Loader2, X } from "lucide-react";
import { BackgroundTask, useTaskStore } from "../model/task-store";
import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

interface TaskProgressCardProps {
  task: BackgroundTask;
  /**
   * The task's own buttons, drawn before the dismiss "×" — what only its kind
   * of task can do (an accounting sync: "Stop" while it runs, "Details" after).
   */
  actions?: React.ReactNode;
}

export function TaskProgressCard({ task, actions }: TaskProgressCardProps) {
  const removeTask = useTaskStore((s) => s.removeTask);

  const isRunning =
    task.status !== "completed" && task.status !== "failed" && task.status !== "cancelled";
  const isCompleted = task.status === "completed";
  const isFailed = task.status === "failed";

  const getExtension = () => {
    if (task.downloadUrl) {
      const ext = task.downloadUrl.split(".").pop()?.split("?")[0]?.toLowerCase();
      if (ext && ext.length <= 4) return ext.toUpperCase();
    }
    const match = task.title.match(/\.([a-zA-Z0-9]+)/);
    if (match && match[1]) return match[1].toUpperCase();
    return null;
  };

  // The chip is the file a task is about (an export's format, an imported
  // file's type), read off the title. An accounting sync is about no file, and
  // its title may hold a dot of its own — "Sync payment of $500.00".
  const namesFile = task.type !== "accounting-sync";
  const extension = namesFile ? getExtension() : null;
  const cleanTitle = namesFile ? task.title.replace(/\s?\(\.[a-zA-Z0-9]+\)$/i, "") : task.title;
  const meta = task.meta as
    { tableKey?: string; columnsCount?: number; companyNames?: unknown } | undefined;
  // The companies an export ran under (recorded on the task) — the card outlives
  // the page's selection, so it says which data it holds.
  const companyNames = Array.isArray(meta?.companyNames)
    ? meta.companyNames.filter((name): name is string => typeof name === "string")
    : [];

  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 p-4 transition-all duration-300 relative group",
        isCompleted
          ? "bg-primary/[0.005] hover:bg-primary/[0.015]"
          : isFailed
            ? "bg-destructive/[0.01] hover:bg-destructive/[0.02]"
            : "bg-primary/[0.01] hover:bg-primary/[0.02]",
      )}
    >
      {/* Top Header Row */}
      <div className="flex items-start gap-3 min-w-0 justify-between">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Squircle Status Icon Container */}
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border transition-all duration-300",
              isCompleted
                ? "bg-primary/10 border-primary/20 text-primary shadow-[0_0_12px_rgba(95,212,176,0.15)]"
                : isFailed
                  ? "bg-destructive/10 border-destructive/20 text-destructive"
                  : "bg-primary/10 border-primary/20 text-primary",
            )}
          >
            {isRunning && <Loader2 className="h-4.5 w-4.5 animate-spin" />}
            {isCompleted && <CheckCircle2 className="h-4.5 w-4.5" />}
            {isFailed && <AlertCircle className="h-4.5 w-4.5" />}
          </div>

          {/* Title and Message */}
          <div className="flex-1 overflow-hidden min-w-0">
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              {meta?.tableKey ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-1.5 min-w-0 cursor-help">
                      <h4 className="text-xs font-semibold truncate text-foreground/90">
                        {cleanTitle}
                      </h4>
                      {extension && (
                        <span className="text-[9px] px-1 py-0.5 bg-muted text-muted-foreground/80 rounded font-bold uppercase tracking-wider font-mono shrink-0 scale-90 origin-left">
                          {extension}
                        </span>
                      )}
                    </div>
                  </TooltipTrigger>
                  <TooltipContent
                    side="top"
                    align="start"
                    className="p-3 shadow-xl border border-border/80 bg-card/95 backdrop-blur-md text-[11px] font-medium max-w-xs z-50"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-primary font-semibold">Table:</span>
                        <span className="font-mono text-foreground/90 bg-muted px-1.5 py-0.5 rounded text-[10px]">
                          {meta.tableKey}
                        </span>
                      </div>
                      {meta.columnsCount !== undefined && (
                        <div className="flex items-center gap-2">
                          <span className="text-primary font-semibold">Columns:</span>
                          <span className="font-mono text-foreground/90 bg-muted px-1.5 py-0.5 rounded text-[10px]">
                            {meta.columnsCount} selected
                          </span>
                        </div>
                      )}
                      {companyNames.length > 0 && (
                        <div className="flex items-start gap-2">
                          <span className="text-primary font-semibold shrink-0">Companies:</span>
                          <span className="text-foreground/90">{companyNames.join(", ")}</span>
                        </div>
                      )}
                    </div>
                  </TooltipContent>
                </Tooltip>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0">
                  <h4 className="text-xs font-semibold truncate text-foreground/90">
                    {cleanTitle}
                  </h4>
                  {extension && (
                    <span className="text-[9px] px-1 py-0.5 bg-muted text-muted-foreground/80 rounded font-bold uppercase tracking-wider font-mono shrink-0 scale-90 origin-left">
                      {extension}
                    </span>
                  )}
                </div>
              )}

              {/* Status Connection Indicator */}
              {isRunning && task.connectionStatus && task.connectionStatus !== "idle" && (
                <span
                  className={cn(
                    "flex items-center gap-0.5 text-[9px] px-1 py-0.5 rounded-md font-medium border uppercase tracking-wider scale-90 origin-right shrink-0 ml-auto",
                    task.connectionStatus === "connected"
                      ? "bg-primary/10 text-primary border-primary/20"
                      : task.connectionStatus === "reconnecting"
                        ? "bg-amber-50 text-amber-600 border-amber-200 animate-pulse"
                        : task.connectionStatus === "error"
                          ? "bg-red-50 text-red-600 border-red-200"
                          : "bg-blue-50 text-blue-600 border-blue-200",
                  )}
                >
                  {task.connectionStatus}
                </span>
              )}
            </div>
            {/* One line; the whole sentence on hover when it is cut. */}
            <p
              className="text-[11px] text-muted-foreground truncate mt-0.5 font-medium leading-relaxed"
              title={task.message || undefined}
            >
              {task.message ||
                (isCompleted
                  ? "Finished successfully"
                  : isFailed
                    ? "Export failed"
                    : "Processing...")}
            </p>
          </div>
        </div>

        {/* Actions Area */}
        <div className="flex items-center gap-1.5 shrink-0 self-center">
          {actions}
          {isCompleted && task.downloadUrl && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-[10px] gap-1 px-2 border-primary/20 hover:bg-primary/10 hover:text-primary text-primary transition-all rounded-lg font-semibold"
              asChild
            >
              <a href={task.downloadUrl} target="_blank" rel="noopener noreferrer">
                <Download className="h-3 w-3" />
                Download
              </a>
            </Button>
          )}
          <button
            onClick={() => removeTask(task.id)}
            className="text-muted-foreground/40 hover:text-primary hover:bg-primary/10 p-1.5 rounded-md transition-all shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {isRunning ? (
          <motion.div
            key="export-progress"
            className="mt-0.5 w-full space-y-1.5 overflow-hidden"
            initial={false}
            animate={{ opacity: 1, maxHeight: 48 }}
            exit={{ opacity: 0, maxHeight: 0, marginTop: 0 }}
            transition={{ duration: 0.14, ease: "easeInOut" }}
          >
            <div className="flex items-center justify-between text-[9px] font-medium text-muted-foreground">
              <span>Running progress</span>
              <span className="font-mono text-[10px] font-semibold text-primary">
                {task.progress}%
              </span>
            </div>
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
              <motion.div
                className="relative h-full rounded-full bg-gradient-to-r from-primary/40 via-primary/75 to-primary"
                initial={{ width: 0 }}
                animate={{ width: `${task.progress}%` }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              >
                <div
                  className="absolute inset-0 animate-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent"
                  style={{ backgroundSize: "200% 100%" }}
                />
              </motion.div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Failed Error Message detail if present */}
      {isFailed && task.errorDetail && (
        <p className="text-[9px] text-destructive bg-destructive/5 border border-destructive/10 px-2 py-1.5 rounded-lg mt-1 font-mono break-all max-h-16 overflow-y-auto">
          {task.errorDetail}
        </p>
      )}
    </div>
  );
}
