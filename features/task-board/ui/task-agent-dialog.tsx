"use client";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { TaskRead } from "@/shared/api/generated/models";
import {
  COLUMN_AGENT_ASSISTANT,
  taskAgentRunFormSchema,
  type TaskAgentRunFormValues,
} from "@/shared/schemas";
import { EditSelectField, EditTextareaField, FormModal, FormModalFooter } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useColumnAgentChoices } from "../hooks/use-column-agent-choices";
import { useRunTaskAgent } from "../hooks/use-run-task-agent";
import { TASK_AGENT_DEFAULT_MESSAGE } from "../model/agent-run";

const FORM_ID = "task-board-run-agent-form";

const emptyValues = (): TaskAgentRunFormValues => ({
  agent: COLUMN_AGENT_ASSISTANT,
  message: "",
});

export interface TaskAgentDialogProps {
  task: Pick<TaskRead, "uuid" | "title" | "company">;
  open: boolean;
  onClose: () => void;
}

/**
 * "Ask the agent" about one card: pick the agent (the Rooler assistant or one
 * of the caller's custom agents) and say what to do — empty asks for a look
 * over the card. Sending starts the run and opens the chat on it.
 */
export function TaskAgentDialog({ task, open, onClose }: TaskAgentDialogProps) {
  const choices = useColumnAgentChoices(open);
  const run = useRunTaskAgent();
  const form = useForm<TaskAgentRunFormValues>({
    resolver: zodResolver(taskAgentRunFormSchema),
    defaultValues: emptyValues(),
  });

  // Every opening starts empty.
  useEffect(() => {
    if (open) form.reset(emptyValues());
  }, [open, form]);

  const agentOptions = useMemo(
    () => [
      { value: COLUMN_AGENT_ASSISTANT, label: "Rooler assistant" },
      ...choices.agents.map((agent) => ({ value: agent.uuid, label: agent.name })),
    ],
    [choices.agents],
  );

  const onSubmit = form.handleSubmit((values) => {
    run.mutate({ task, agent: values.agent, message: values.message });
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && !run.isPending) onClose();
      }}
      title="Ask the agent"
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={onClose}
          isPending={run.isPending}
          submitLabel="Ask"
        />
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={onSubmit} className="flex flex-col gap-4">
          <p className="px-1 text-sm text-label-secondary">
            The agent gets “{task.title}” with its state, next steps, subtasks and recent activity.
            The chat opens with its answer, and you can keep talking there.
          </p>
          <EditSelectField
            control={form.control}
            name="agent"
            label="Agent"
            options={agentOptions}
            required
          />
          {choices.isAgentsError ? (
            <p className="-mt-2 px-1 text-xs text-label-tertiary">
              Could not load your agents — the Rooler assistant is still available.
            </p>
          ) : null}
          <EditTextareaField
            control={form.control}
            name="message"
            label="What should it do?"
            placeholder={TASK_AGENT_DEFAULT_MESSAGE}
          />
        </form>
      </Form>
    </FormModal>
  );
}
