"use client";

import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";

import { useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useOffboardingProcessDetailQuery } from "../hooks/use-offboarding-process-detail-query";
import { type OffboardingTaskInstanceRead } from "../model/types";
import { OffboardingTaskStatus } from "../model/types";
import { ApproveDocumentDialog } from "./approve-document-dialog";
import { BlockTaskDialog } from "./block-task-dialog";
import { CancelProcessDialog } from "./cancel-process-dialog";
import { CompleteTaskDialog } from "./complete-task-dialog";
import { MoveStageDialog } from "./move-stage-dialog";
import { ProcessHeader } from "./process-header";
import { ProcessSeparationPanel } from "./process-separation-panel";
import { ScheduleTaskDialog } from "./schedule-task-dialog";
import { SeparationFormDialog, type SeparationFormMode } from "./separation-form-dialog";
import { StageInstanceCard } from "./stage-instance-card";
import { UploadDocumentDialog } from "./upload-document-dialog";

export interface OffboardingProcessDetailProps {
  processUuid: string;
  /** Where the back button returns to. */
  basePath: string;
}

export function OffboardingProcessDetail({ processUuid, basePath }: OffboardingProcessDetailProps) {
  const router = useScopedRouter();
  const { data: process, isLoading, isError } = useOffboardingProcessDetailQuery(processUuid);

  // Dialog state — tracked separately per action so dropdown items can dispatch
  // them independently of the parent timeline.
  const [completeTask, setCompleteTask] = useState<OffboardingTaskInstanceRead | null>(null);
  const [blockTask, setBlockTask] = useState<OffboardingTaskInstanceRead | null>(null);
  const [uploadTask, setUploadTask] = useState<OffboardingTaskInstanceRead | null>(null);
  const [approveTask, setApproveTask] = useState<OffboardingTaskInstanceRead | null>(null);
  const [scheduleTask, setScheduleTask] = useState<OffboardingTaskInstanceRead | null>(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const [separationForm, setSeparationForm] = useState<SeparationFormMode | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  const stages = useMemo(() => {
    const list = [...(process?.stages ?? [])];
    list.sort((a, b) => a.sequence - b.sequence);
    return list;
  }, [process?.stages]);

  const currentStageUuid = useMemo(() => stages.find((s) => s.is_current)?.uuid ?? null, [stages]);

  // Derive done-ness per stage: all required tasks are completed or skipped.
  const stageStatus = useMemo(() => {
    const currentIdx = stages.findIndex((s) => s.is_current);
    return stages.map((stage, idx) => {
      const tasks = stage.tasks ?? [];
      const allTerminal = tasks.every(
        (t) =>
          t.status === OffboardingTaskStatus.completed ||
          t.status === OffboardingTaskStatus.skipped,
      );
      const isCurrent = stage.is_current === true;
      // A stage before the current one is implicitly done. The terminal check
      // catches stages with no tasks (still considered done if process moved
      // past them).
      const isDone = !isCurrent && (currentIdx < 0 ? allTerminal : idx < currentIdx || allTerminal);
      return { isCurrent, isDone };
    });
  }, [stages]);

  // `driver` is never null on an offboarding process — it's always
  // driver-triggered, so no candidate fallback is needed here.
  const driverName = process?.driver?.full_name?.trim() || "";

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-6">
      <Button
        variant="ghost"
        size="sm"
        className="h-8 w-fit gap-2"
        onClick={() => router.push(basePath)}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Offboarding
      </Button>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : isError || !process ? (
        <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
          Process not found.
        </div>
      ) : (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">
            {driverName || "Unnamed driver"}
          </h1>

          <ProcessHeader
            process={process}
            onMoveStage={() => setMoveOpen(true)}
            onComplete={() => setSeparationForm("complete")}
            onCancel={() => setCancelOpen(true)}
          />

          <ProcessSeparationPanel process={process} onEdit={() => setSeparationForm("edit")} />

          <section className="flex flex-col">
            <div className="mb-2 flex items-baseline justify-between border-b border-border/60 pb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Timeline
              </h2>
              <p className="text-xs text-muted-foreground">
                {stages.length} {stages.length === 1 ? "stage" : "stages"}
              </p>
            </div>
            <div className="flex flex-col">
              {stages.map((stage, idx) => {
                const status = stageStatus[idx] ?? { isCurrent: false, isDone: false };
                return (
                  <StageInstanceCard
                    key={stage.uuid}
                    stage={stage}
                    isFirst={idx === 0}
                    isLast={idx === stages.length - 1}
                    isCurrent={status.isCurrent}
                    isDone={status.isDone}
                    onCompleteTask={setCompleteTask}
                    onBlockTask={setBlockTask}
                    onUploadTask={setUploadTask}
                    onApproveTask={setApproveTask}
                    onScheduleTask={setScheduleTask}
                  />
                );
              })}
            </div>
            {stages.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">
                This exit checklist has no stages — the template it started from was empty, so the
                process was completed on the spot.
              </p>
            ) : null}
          </section>
        </>
      )}

      <CompleteTaskDialog
        open={completeTask !== null}
        taskUuid={completeTask?.uuid ?? null}
        taskTitle={completeTask?.title ?? ""}
        onClose={() => setCompleteTask(null)}
      />
      <BlockTaskDialog
        open={blockTask !== null}
        taskUuid={blockTask?.uuid ?? null}
        taskTitle={blockTask?.title ?? ""}
        onClose={() => setBlockTask(null)}
      />
      <UploadDocumentDialog
        open={uploadTask !== null}
        taskUuid={uploadTask?.uuid ?? null}
        taskTitle={uploadTask?.title ?? ""}
        requiresApproval={uploadTask?.requires_approval ?? false}
        onClose={() => setUploadTask(null)}
      />
      <ApproveDocumentDialog
        open={approveTask !== null}
        taskUuid={approveTask?.uuid ?? null}
        taskTitle={approveTask?.title ?? ""}
        onClose={() => setApproveTask(null)}
      />
      <ScheduleTaskDialog
        open={scheduleTask !== null}
        taskUuid={scheduleTask?.uuid ?? null}
        taskTitle={scheduleTask?.title ?? ""}
        scheduledAt={scheduleTask?.scheduled_at ?? null}
        scheduledLocation={scheduleTask?.scheduled_location ?? null}
        taskKind={scheduleTask?.kind ?? null}
        yardVisit={scheduleTask?.yard_visit ?? null}
        companyUuid={process?.company?.uuid ?? null}
        onClose={() => setScheduleTask(null)}
      />
      {process ? (
        <SeparationFormDialog
          open={separationForm !== null}
          mode={separationForm ?? "edit"}
          process={process}
          onClose={() => setSeparationForm(null)}
        />
      ) : null}
      <CancelProcessDialog
        open={cancelOpen}
        processUuid={process?.uuid ?? null}
        onClose={() => setCancelOpen(false)}
      />
      <MoveStageDialog
        open={moveOpen}
        processUuid={process?.uuid ?? null}
        stages={stages}
        currentStageUuid={currentStageUuid}
        onClose={() => setMoveOpen(false)}
      />
    </div>
  );
}
