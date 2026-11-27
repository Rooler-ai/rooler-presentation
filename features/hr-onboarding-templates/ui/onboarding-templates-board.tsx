"use client";

import { useMemo, useState } from "react";
import { ChevronRight, ClipboardList, Plus, Trash2 } from "lucide-react";

import { ConfirmDialog, showErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";

import { useOnboardingTemplatesQuery } from "../hooks/use-onboarding-templates-query";
import { useDeleteOnboardingTemplateMutation } from "../hooks/use-onboarding-template-mutations";
import { CONTRACT_TYPE_LABEL } from "../model/labels";
import type { OnboardingTemplateListRead } from "../model/types";

export interface OnboardingTemplatesBoardProps {
  /** App-relative root the templates hang off; the scoped router adds the organization. */
  basePath?: string;
}

/**
 * Onboarding templates list. Hierarchy is asymmetric on purpose: default
 * templates carry the operational weight (they auto-apply to new hires), so
 * they get hero cards at the top; the rest are tight rows below.
 *
 * The contract-type grouping was dropped — it over-structured the page when
 * only a few templates exist per company. Contract type now reads as a
 * single inline chip per item.
 */
export function OnboardingTemplatesBoard({ basePath }: OnboardingTemplatesBoardProps = {}) {
  const router = useScopedRouter();
  const { data, isLoading } = useOnboardingTemplatesQuery();
  const deleteMutation = useDeleteOnboardingTemplateMutation();
  const [pendingDelete, setPendingDelete] = useState<OnboardingTemplateListRead | null>(null);

  const root = basePath ?? "/company-settings/boarding-templates/onboarding";
  const goTo = (uuid: string) => router.push(`${root}/${uuid}`);

  const templates = useMemo(() => data?.items ?? [], [data]);

  const { defaults, others, activeCount } = useMemo(() => {
    const sortByUsage = (a: OnboardingTemplateListRead, b: OnboardingTemplateListRead) => {
      if (a.times_used !== b.times_used) return b.times_used - a.times_used;
      return a.name.localeCompare(b.name);
    };
    return {
      defaults: templates.filter((t) => t.is_default).sort(sortByUsage),
      others: templates.filter((t) => !t.is_default).sort(sortByUsage),
      activeCount: templates.filter((t) => t.is_active).length,
    };
  }, [templates]);

  const handleDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteMutation.mutateAsync(pendingDelete.uuid);
      showSuccessToast("Template deleted");
      setPendingDelete(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-6">
      {/* No title of its own: the page header names the section and the tab
          above names this half of it — a third heading only repeated them.
          What is left is the count, which neither of those says. */}
      <header className="flex items-center justify-between gap-4">
        <p className="text-sm tabular-nums text-label-secondary">
          <span className="text-label">{templates.length}</span>{" "}
          {templates.length === 1 ? "template" : "templates"}
          <span className="mx-1.5">·</span>
          <span className="text-label">{activeCount}</span> active
        </p>
        <Can permission={PERMISSIONS.ONBOARDING_TEMPLATE_CREATE}>
          <Button
            className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
            onClick={() => router.push(`${root}/new`)}
          >
            <Plus className="mr-1.5 size-4" />
            Add template
          </Button>
        </Can>
      </header>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-28 w-full" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : templates.length === 0 ? (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ClipboardList />
            </EmptyMedia>
            <EmptyTitle>No onboarding templates yet</EmptyTitle>
            <EmptyDescription>
              Build a reusable sequence of stages and tasks new hires move through after they
              accept.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-8">
          {defaults.length > 0 ? (
            <section className="flex flex-col gap-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {defaults.length === 1 ? "Default template" : "Default templates"}
              </h2>
              {/* Flex-wrap with a fixed card width so a default card doesn't
                  stretch to half the page on wide screens — it stays a stable
                  ~340px tile regardless of how many sit beside it. */}
              <div className="flex flex-wrap gap-3">
                {defaults.map((tpl) => (
                  <FeaturedCard
                    key={tpl.uuid}
                    template={tpl}
                    onOpen={() => goTo(tpl.uuid)}
                    onDelete={() => setPendingDelete(tpl)}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {others.length > 0 ? (
            <section className="flex flex-col gap-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {defaults.length > 0 ? "Other templates" : "Templates"}
              </h2>
              <ul className="border-t border-border/60">
                {others.map((tpl) => (
                  <TemplateRow
                    key={tpl.uuid}
                    template={tpl}
                    onOpen={() => goTo(tpl.uuid)}
                    onDelete={() => setPendingDelete(tpl)}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(o) => (!o ? setPendingDelete(null) : undefined)}
        title="Delete this template?"
        description={
          <>
            {pendingDelete?.name ?? "This template"} will be removed. In-progress processes already
            created from it will keep their own copy of the stages and tasks.
          </>
        }
        confirmLabel="Delete"
        onConfirm={() => {
          void handleDelete();
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

interface RowOrCardProps {
  template: OnboardingTemplateListRead;
  onOpen: () => void;
  onDelete: () => void;
}

function FeaturedCard({ template, onOpen, onDelete }: RowOrCardProps) {
  const contractLabel = template.contract_type ? CONTRACT_TYPE_LABEL[template.contract_type] : null;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        "group relative flex w-full cursor-pointer flex-col gap-2 rounded-lg border bg-card p-4 sm:w-[340px]",
        "transition-colors hover:border-foreground/30 hover:bg-accent/40",
        !template.is_active && "opacity-60",
      )}
    >
      {/* Default marker — small filled dot anchors the card visually to the
          rail-dot motif used in the builder. */}
      <div className="flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-foreground" aria-hidden />
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          Default {contractLabel ? `· ${contractLabel.toLowerCase()}` : "· any contract"}
        </span>
      </div>

      <div className="flex flex-col gap-0.5">
        <span className="text-base font-semibold tracking-tight text-foreground">
          {template.name}
        </span>
        {template.description ? (
          <p className="line-clamp-2 text-xs text-muted-foreground">{template.description}</p>
        ) : null}
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
        <span>
          <span className="text-foreground">{template.times_used}</span> used
        </span>
        {!template.is_active ? (
          <>
            <span aria-hidden>·</span>
            <span className="uppercase tracking-wider">Inactive</span>
          </>
        ) : null}
      </div>

      <Can permission={PERMISSIONS.ONBOARDING_TEMPLATE_DELETE}>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute right-2 top-2 h-7 w-7 text-destructive opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          aria-label="Delete template"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </Can>
    </div>
  );
}

function TemplateRow({ template, onOpen, onDelete }: RowOrCardProps) {
  const contractLabel = template.contract_type ? CONTRACT_TYPE_LABEL[template.contract_type] : null;
  return (
    <li
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        "group flex cursor-pointer items-center gap-4 border-b border-border/60 px-2 py-3",
        "transition-colors hover:bg-accent/40",
        !template.is_active && "opacity-60",
      )}
    >
      <div className="min-w-0 flex-1">
        <span className="truncate font-medium text-foreground">{template.name}</span>
        {template.description ? (
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
            {template.description}
          </p>
        ) : null}
      </div>

      <div className="flex items-center gap-4 text-xs text-muted-foreground tabular-nums">
        {contractLabel ? (
          <span className="hidden sm:inline">{contractLabel}</span>
        ) : (
          <span className="hidden text-muted-foreground/60 sm:inline">Any contract</span>
        )}
        {!template.is_active ? <span className="uppercase tracking-wider">Inactive</span> : null}
        <span>
          <span className="text-foreground">{template.times_used}</span> used
        </span>
      </div>

      <div className="flex w-12 shrink-0 items-center justify-end gap-0.5">
        <Can permission={PERMISSIONS.ONBOARDING_TEMPLATE_DELETE}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            aria-label="Delete template"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </Can>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
    </li>
  );
}

export default OnboardingTemplatesBoard;
