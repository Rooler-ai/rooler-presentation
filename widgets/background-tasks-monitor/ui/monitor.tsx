"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { AccountingSyncTaskActions } from "@/entities/accounting-sync";
import { useTaskStore, type BackgroundTask } from "@/entities/task/model/task-store";
import { TaskProgressCard } from "@/entities/task/ui/task-progress-card";
import { Trash2, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";

/**
 * What only one kind of task can do, as buttons on its card. An accounting
 * sync: "Stop" while it runs, "Details" once it is over.
 */
const taskActions = (task: BackgroundTask): React.ReactNode =>
  task.type === "accounting-sync" ? <AccountingSyncTaskActions task={task} /> : undefined;

export function BackgroundTasksMonitor() {
  const tasksRecord = useTaskStore((state) => state.tasks);
  const removeTask = useTaskStore((state) => state.removeTask);

  const [isCollapsed, setIsCollapsed] = useState(false);

  const tasks = useMemo(() => {
    return Object.values(tasksRecord).sort((a, b) => b.createdAt - a.createdAt);
  }, [tasksRecord]);

  const prevTasksCount = useRef(tasks.length);

  // Auto-expand when a new task is added
  useEffect(() => {
    if (tasks.length > prevTasksCount.current) {
      setIsCollapsed(false);
    }
    prevTasksCount.current = tasks.length;
  }, [tasks.length]);

  const hasCompleted = useMemo(
    () =>
      tasks.some(
        (t) => t.status === "completed" || t.status === "failed" || t.status === "cancelled",
      ),
    [tasks],
  );

  const hasActive = useMemo(
    () => tasks.some((t) => t.status === "pending" || t.status === "running"),
    [tasks],
  );

  const clearCompleted = () => {
    tasks.forEach((task) => {
      if (task.status === "completed" || task.status === "failed" || task.status === "cancelled") {
        removeTask(task.id);
      }
    });
  };

  return (
    <div className="fixed bottom-4 right-4 md:bottom-6 md:right-6 z-50 w-[calc(100%-2rem)] md:w-[360px] left-4 md:left-auto pointer-events-none">
      <AnimatePresence>
        {tasks.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 25, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95, transition: { duration: 0.2 } }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card/90 backdrop-blur-md shadow-[0_12px_40px_rgba(0,0,0,0.04)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.25)]"
          >
            {/* Premium Header */}
            <div
              className={cn(
                "flex items-center justify-between px-4 py-3 bg-muted/10 transition-all duration-300",
                !isCollapsed && "border-b border-border/50",
              )}
            >
              <div
                className="flex items-center gap-2 cursor-pointer select-none pointer-events-auto group/title"
                onClick={() => setIsCollapsed(!isCollapsed)}
              >
                <div className="relative flex h-2 w-2">
                  {hasActive ? (
                    <>
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                    </>
                  ) : (
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-muted-foreground/40"></span>
                  )}
                </div>
                <span className="text-xs font-semibold text-foreground/80 tracking-tight group-hover/title:text-primary transition-colors duration-200">
                  Background Tasks
                </span>
                <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full font-medium">
                  {tasks.length}
                </span>
              </div>
              <div className="flex items-center gap-1.5 pointer-events-auto">
                {hasCompleted && !isCollapsed && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearCompleted}
                    className="h-6 text-[10px] text-muted-foreground hover:text-primary hover:bg-primary/10 gap-1 px-2 rounded-lg"
                  >
                    <Trash2 className="h-3 w-3" />
                    Clear Finished
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsCollapsed(!isCollapsed)}
                  className="h-6 w-6 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg"
                >
                  {isCollapsed ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </div>

            {/* Scrollable Task List inside the Window */}
            <motion.div
              initial={false}
              animate={{
                height: isCollapsed ? 0 : "auto",
                opacity: isCollapsed ? 0 : 1,
              }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              className="flex flex-col max-h-[260px] md:max-h-[360px] overflow-y-auto divide-y divide-border/40 scrollbar-thin overflow-hidden"
            >
              <AnimatePresence initial={false}>
                {tasks.map((task) => (
                  <motion.div
                    key={task.id}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0, transition: { duration: 0.18 } }}
                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                    className="overflow-hidden"
                  >
                    <TaskProgressCard task={task} actions={taskActions(task)} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
