"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import {
  SOP_EDIT_LANGUAGE_PARAM,
  SOP_LIBRARY_PATH,
  sopDraftIn,
  sopHref,
  sopKeys,
  sopLanguageLabel,
  sopRequestedLanguage,
  toSopRegulatoryKind,
  useSopDraftQuery,
  useSopQuery,
  useSopVersionQuery,
  useSopVersionsQuery,
  type SopDetail,
  type SopLiveValueHint,
} from "@/entities/sop";
import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { isNotFoundError } from "@/shared/lib";
import { useScopeKey } from "@/shared/tenancy";
import { DetailPageHeader, ReportingBoundary, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconAlertTriangle, IconInfoCircle, IconLock01 } from "@/shared/ui/icons";

import { useAllowlistDriftCheck } from "../hooks/use-allowlist-drift-check";
import { useDraftSession, type DraftSession } from "../hooks/use-draft-session";
import { isSessionStopped, saveIndicatorOf } from "../lib/draft-session";
import { PART382_LIVE_VALUE_REASON, collectLiveValueKeys } from "../lib/live-values";
import { PublishSopDialog } from "./publish-sop-dialog";
import { PublishTranslationDialog } from "./publish-translation-dialog";
import { SaveStateIndicator } from "./save-state-indicator";
import { SopDraftEditor } from "./sop-draft-editor";

/** The body under the header: 4px of the secondary background, then one white panel. */
function Body({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
      <div className="flex min-h-0 flex-1 flex-col bg-surface">{children}</div>
    </div>
  );
}

function Notice({
  tone,
  children,
  action,
}: {
  tone: "red" | "orange" | "blue";
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const toneClass = {
    red: "bg-accent-red/10 text-accent-red",
    orange: "bg-accent-orange/10 text-accent-orange",
    blue: "bg-accent-blue/10 text-accent-blue",
  }[tone];
  const Icon = tone === "blue" ? IconInfoCircle : IconAlertTriangle;
  return (
    <div
      role={tone === "blue" ? "status" : "alert"}
      className={`mx-4 mt-3 flex flex-wrap items-start gap-x-3 gap-y-2 rounded-lg px-3 py-2 text-sm md:mx-6 ${toneClass}`}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

function Problem({
  sopUuid,
  title,
  description,
}: {
  sopUuid?: string;
  title: string;
  description: string;
}) {
  return (
    <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
      <p className="text-base font-medium text-label">{title}</p>
      <p className="text-sm text-label-secondary">{description}</p>
      <Button asChild variant="outline" className="h-9 rounded-[10px] border-line shadow-none">
        <ScopedLink href={sopUuid ? sopHref(sopUuid) : SOP_LIBRARY_PATH}>
          {sopUuid ? "Back to the SOP" : "Back to the SOP library"}
        </ScopedLink>
      </Button>
    </div>
  );
}

/**
 * How long after the last autosave the SOP is read again for its
 * `live_value_hints` (they come with the SOP's read, not the draft's): one
 * read per pause in typing, not one per save.
 */
const HINTS_REFRESH_MS = 10_000;

const NO_HINTS: readonly SopLiveValueHint[] = [];

/**
 * A translation may use only the live values of the version it translates
 * (the backend refuses others): that version's keys, read from its content;
 * `null` until it is read, or for the SOP's own language.
 */
function useTranslatedVersionKeys(
  sopUuid: string,
  translatesVersion: number | null,
): ReadonlySet<string> | null {
  const on = translatesVersion != null;
  const versions = useSopVersionsQuery(sopUuid, on);
  const versionUuid = on
    ? (versions.data?.find((version) => version.number === translatesVersion)?.uuid ?? null)
    : null;
  const version = useSopVersionQuery(sopUuid, versionUuid);
  const content = version.data?.content;
  return useMemo(() => (content ? collectLiveValueKeys(content) : null), [content]);
}

/** After this session saved, read the SOP again once saving pauses — the plain read only. */
function useRefreshHintsAfterSave(sopUuid: string, revision: number, saved: boolean, on: boolean) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  useEffect(() => {
    if (!on || !saved) return;
    const timer = setTimeout(() => {
      void queryClient.refetchQueries({
        queryKey: sopKeys.detail(scopeKey, sopUuid),
        exact: true,
      });
    }, HINTS_REFRESH_MS);
    return () => clearTimeout(timer);
  }, [on, queryClient, revision, saved, scopeKey, sopUuid]);
}

function EditorSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-6 py-5">
      <Skeleton className="h-6 w-1/2 rounded-md" />
      <Skeleton className="h-40 rounded-xl" />
    </div>
  );
}

/**
 * The SOP editor's route (`/general/sops/{uuid}/edit`): the SOP read decides
 * whether this person may edit it (`can_edit`, not retired); then one editing
 * session of the draft in the SOP's own language, or with `?language=ru` of
 * that translation's draft (backend handoff 22 — started from the SOP page's
 * Translations; the same lock and autosave, its own Publish). From handoff 25
 * the source draft offers its typed-amount hints, read again with the SOP
 * ~10 s after the autosave pauses.
 */
export function SopEditorPage({ sopUuid }: { sopUuid: string }) {
  const searchParams = useSearchParams();
  const requestedLanguage = searchParams.get(SOP_EDIT_LANGUAGE_PARAM);
  // The source read: its `drafts`, `translations` and `can_publish` are the editor's.
  const { data: sop, isLoading, isError, error, refetch } = useSopQuery(sopUuid);
  useBreadcrumbLabel(sopUuid, sop?.title ?? null);

  // Gated on `!sop`: a failed background refetch keeps the data, and the open editor with it.
  if (!sop && isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <DetailPageHeader title="Edit SOP" backHref={sopHref(sopUuid)} />
        <Body>
          <EditorSkeleton />
        </Body>
      </div>
    );
  }
  if (!sop && isError && isNotFoundError(error)) {
    return (
      <Problem
        title="SOP not found"
        description="It may have been removed, or it is not one you can read."
      />
    );
  }
  if (!sop) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This SOP could not be loaded.</p>
        <div className="flex gap-2">
          <Button variant="outline" className="h-9 rounded-[10px]" onClick={() => void refetch()}>
            Try again
          </Button>
          <Button asChild variant="outline" className="h-9 rounded-[10px]">
            <ScopedLink href={sopHref(sopUuid)}>Back to the SOP</ScopedLink>
          </Button>
        </div>
      </div>
    );
  }
  if (sop.status === "retired") {
    return (
      <Problem
        sopUuid={sop.uuid}
        title="This SOP is retired"
        description="A retired SOP can't be edited or published. Copy it to start a new one."
      />
    );
  }
  if (!sop.can_edit) {
    return (
      <Problem
        sopUuid={sop.uuid}
        title="You can't edit this SOP"
        description="Only its department's manager or delegate — and its members, when the SOP allows it — edit it."
      />
    );
  }
  const translation = sopRequestedLanguage(requestedLanguage, sop.source_language);
  // Keyed per language: a switch is a new session (its own lock and autosave).
  return (
    <SopEditSession
      key={translation ?? sop.source_language}
      sop={sop}
      language={translation ?? sop.source_language}
    />
  );
}

function SopEditSession({ sop, language }: { sop: SopDetail; language: string }) {
  const isTranslation = language !== sop.source_language;
  const session = useDraftSession(sop.uuid, language);
  useAllowlistDriftCheck();
  const { state } = session;
  const [publishing, setPublishing] = useState(false);

  const stopped = isSessionStopped(state);
  const unpublished =
    state.savedThisSession || Boolean(sopDraftIn(sop, language)?.unpublished_changes);
  const translatesVersion = state.draft?.translates_version ?? null;
  const aiDrafted = Boolean(state.draft?.ai_drafted);
  const part382 = toSopRegulatoryKind(sop.regulatory_kind) === "part382_materials";
  // The hints are the source draft's (the SOP's own read): not offered on a translation or a Part 382 SOP.
  const offerHints = !isTranslation && !part382;
  useRefreshHintsAfterSave(sop.uuid, state.revision, state.savedThisSession, offerHints);
  const translatedKeys = useTranslatedVersionKeys(
    sop.uuid,
    isTranslation ? translatesVersion : null,
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DetailPageHeader
        title={sop.title}
        backHref={sopHref(sop.uuid, isTranslation ? language : null)}
        statusSlot={
          <span className="flex min-w-0 items-center gap-3">
            {isTranslation ? (
              <span className="truncate text-sm text-label">
                {translatesVersion != null
                  ? `Translating version ${translatesVersion} into ${sopLanguageLabel(language)}`
                  : `Translating into ${sopLanguageLabel(language)}`}
              </span>
            ) : null}
            <SaveStateIndicator
              indicator={saveIndicatorOf(state)}
              onRetry={() => void session.flush()}
            />
            {unpublished && state.lock === "held" ? (
              <span className="truncate text-sm text-label-secondary">Unpublished changes</span>
            ) : null}
          </span>
        }
      >
        {sop.can_publish ? (
          <Button
            type="button"
            className="h-9 rounded-[10px] px-4 shadow-none"
            disabled={state.lock !== "held" || stopped}
            onClick={() => setPublishing(true)}
          >
            Publish
          </Button>
        ) : null}
      </DetailPageHeader>

      <Body>
        {isTranslation && aiDrafted ? (
          <Notice tone="blue">AI draft: you review it when you publish.</Notice>
        ) : null}
        <ReportingBoundary name="sop-editor" variant="compact" fallbackClassName="h-64">
          <SessionBody
            sop={sop}
            language={language}
            session={session}
            liveValueDisabledReason={part382 ? PART382_LIVE_VALUE_REASON : null}
            liveValueKeys={translatedKeys}
            liveValueHints={offerHints ? (sop.live_value_hints ?? []) : NO_HINTS}
          />
        </ReportingBoundary>
      </Body>

      {publishing && isTranslation ? (
        <ReportingBoundary name="sop-editor-publish-translation">
          <PublishTranslationDialog
            sop={sop}
            language={language}
            translatesVersion={translatesVersion}
            aiDrafted={aiDrafted}
            open
            onOpenChange={(open) => {
              if (!open) setPublishing(false);
            }}
            flush={session.flush}
          />
        </ReportingBoundary>
      ) : publishing ? (
        <ReportingBoundary name="sop-editor-publish">
          <PublishSopDialog
            sop={sop}
            open
            onOpenChange={(open) => {
              if (!open) setPublishing(false);
            }}
            flush={session.flush}
          />
        </ReportingBoundary>
      ) : null}
    </div>
  );
}

function SessionBody({
  sop,
  language,
  session,
  liveValueDisabledReason,
  liveValueKeys,
  liveValueHints,
}: {
  sop: SopDetail;
  language: string;
  session: DraftSession;
  liveValueDisabledReason: string | null;
  liveValueKeys: ReadonlySet<string> | null;
  liveValueHints: readonly SopLiveValueHint[];
}) {
  const { state } = session;

  if (state.lock === "locked") {
    return (
      <LockedDraftView
        sop={sop}
        language={language}
        message={state.problem?.message ?? null}
        onRetry={session.reload}
      />
    );
  }
  if (state.lock === "failed") {
    return (
      <Notice
        tone="red"
        action={
          <Button type="button" size="sm" variant="outline" onClick={session.reload}>
            Try again
          </Button>
        }
      >
        {state.problem?.message ?? "Couldn't open the draft."}
      </Notice>
    );
  }
  if (!state.draft) return <EditorSkeleton />;

  const problem = state.problem;
  return (
    <>
      {problem?.kind === "stale" ? (
        <Notice
          tone="orange"
          action={
            <Button type="button" size="sm" variant="outline" onClick={session.reload}>
              Reload
            </Button>
          }
        >
          <p>{problem.message}</p>
          <p className="text-xs opacity-80">
            Reloading opens the newer draft; changes made here since the last save are lost.
          </p>
        </Notice>
      ) : null}
      {problem?.kind === "stopped" ? <Notice tone="red">{problem.message}</Notice> : null}
      {problem?.kind === "invalid" ? (
        <Notice tone="red">
          <p>{problem.message}</p>
          <p className="text-xs opacity-80">Change it and the draft is saved again.</p>
        </Notice>
      ) : null}
      {problem?.kind === "failed" ? (
        <Notice
          tone="red"
          action={
            <Button type="button" size="sm" variant="outline" onClick={() => void session.flush()}>
              Retry
            </Button>
          }
        >
          {problem.message} Your changes are kept here and saved again on the next edit.
        </Notice>
      ) : null}
      <SopDraftEditor
        key={state.loadId}
        draft={state.draft}
        editable={!isSessionStopped(state)}
        onBaseline={session.setBaseline}
        onEdit={session.markEdited}
        sopUuid={sop.uuid}
        liveValueDisabledReason={liveValueDisabledReason}
        liveValueKeys={liveValueKeys}
        liveValueHints={liveValueHints}
      />
    </>
  );
}

/** Someone else holds the lock: their name, the draft as last saved (read-only), "Try again". */
function LockedDraftView({
  sop,
  language,
  message,
  onRetry,
}: {
  sop: SopDetail;
  language: string;
  message: string | null;
  onRetry: () => void;
}) {
  const draft = useSopDraftQuery(sop.uuid, language);
  const name = draft.data?.locked_by?.full_name?.trim();
  const retry = () => {
    void draft.refetch();
    onRetry();
  };

  return (
    <>
      <Notice
        tone="blue"
        action={
          <Button type="button" size="sm" variant="outline" onClick={retry}>
            Try again
          </Button>
        }
      >
        <p className="flex items-center gap-1.5 font-medium">
          <IconLock01 className="size-4 shrink-0" aria-hidden />
          {name ? `${name} is editing` : (message ?? "Someone else is editing this draft.")}
        </p>
        <p className="text-xs opacity-80">
          You can read the draft as it was last saved. Try again when they&apos;re done.
        </p>
      </Notice>
      {draft.data ? (
        <SopDraftEditor
          key={`readonly-${draft.dataUpdatedAt}`}
          draft={draft.data}
          editable={false}
        />
      ) : draft.isError ? null : (
        <EditorSkeleton />
      )}
    </>
  );
}
