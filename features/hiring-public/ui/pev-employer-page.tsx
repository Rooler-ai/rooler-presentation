"use client";

import { useEffect, useRef } from "react";

import { Spinner } from "@/shared/ui/components/spinner";

import {
  useDownloadPevPdfMutation,
  usePevEmployerPageQuery,
  usePevSession,
  type PevPdfKind,
} from "../hooks/use-pev-employer";
import { HiringLinkError } from "./hiring-link-error";
import { PevEmployerAnswerForm } from "./pev-employer-answer-form";
import { PevEmployerCodeCard } from "./pev-employer-code-card";
import { PevEmployerDoneCard, PevEmployerLockedCard } from "./pev-employer-done-card";
import { PevEmployerSummaryCard } from "./pev-employer-summary-card";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * The previous employer's answer page (`/hiring/pev-response/{token}`, 49 CFR
 * 391.23). No login: the link opens on a code screen (a forwarded link shows
 * only the masked email), an emailed code opens a 30-minute page session, then
 * the request summary, the answer form, and the confirmation with a copy.
 */
export function PevEmployerPage({ token }: { token: string }) {
  const { session, expiresAt, save, clear } = usePevSession(token);
  const pageQuery = usePevEmployerPageQuery(token, session);
  const download = useDownloadPevPdfMutation(token, clear);
  const loaded = pageQuery.data;

  // A stored session the backend no longer honours (ended, or replaced by a new code elsewhere).
  const checked = useRef(false);
  useEffect(() => {
    if (!loaded || checked.current) return;
    checked.current = true;
    if (session && !loaded.session_active) clear();
  }, [loaded, session, clear]);

  if (pageQuery.isPending) {
    return (
      <PublicCard className="flex justify-center py-12">
        <Spinner className="size-6 text-label-tertiary" />
      </PublicCard>
    );
  }
  if (pageQuery.isError) {
    return <HiringLinkError error={pageQuery.error} onRetry={() => pageQuery.refetch()} />;
  }

  const data = pageQuery.data;
  const reference = data.summary?.reference ?? data.reference ?? "PEV";
  const downloading = download.isPending ? (download.variables?.kind ?? null) : null;
  const onDownload = (kind: PevPdfKind) => {
    if (session) download.mutate({ kind, session, reference });
  };

  if (data.state === "answered") {
    return (
      <PevEmployerDoneCard
        submitted={data.submitted}
        withSession={Boolean(data.session_active && session)}
        releaseAvailable={Boolean(data.summary?.release_available)}
        downloading={downloading}
        onDownload={onDownload}
      />
    );
  }
  if (data.state === "locked") return <PevEmployerLockedCard companyName={data.company_name} />;

  if (data.session_active && data.summary) {
    return (
      <>
        <PevEmployerSummaryCard
          summary={data.summary}
          sessionExpiresAt={session ? expiresAt : null}
          onDownloadRelease={() => onDownload("release")}
          downloadingRelease={downloading === "release"}
        />
        <PevEmployerAnswerForm
          token={token}
          page={data}
          summary={data.summary}
          session={session}
          onSession={save}
          onSessionEnded={clear}
        />
      </>
    );
  }

  return <PevEmployerCodeCard token={token} page={data} onSession={save} />;
}
