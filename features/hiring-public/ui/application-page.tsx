"use client";

import { useEffect, useState } from "react";

import type { SignedRead } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconRefreshCw } from "@/shared/ui/icons";

import {
  useApplicationDraftQuery,
  useApplicationFormQuery,
  useApplicationStartQuery,
} from "../hooks/use-application-queries";
import type { ApplicationStart } from "../model/application-form";
import { ApplicationFormView } from "./application-form-view";
import { ApplicationSignedCard } from "./application-signed-card";
import { ApplicationStartCard } from "./application-start-card";
import { HiringLinkError } from "./hiring-link-error";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * The driver application (`/hiring/applications/{token}`): the start page and
 * the share authorization, then the 16-page form and "Review and sign", then
 * the signed state. Unauthenticated — the link token is the credential.
 */
export function ApplicationPage({ token }: { token: string }) {
  const startQuery = useApplicationStartQuery(token);
  const [stage, setStage] = useState<"start" | "form">("start");
  const [signed, setSigned] = useState<SignedRead | null>(null);
  const [linkError, setLinkError] = useState<unknown>(null);
  const [reloadMessage, setReloadMessage] = useState<string | null>(null);

  /**
   * A write answered 404 / 409 / 410: the link expired, the application was
   * signed meanwhile, the share box is not ticked, or a text the page showed
   * changed. The start read tells which.
   */
  const onConflict = async (error: unknown) => {
    const status = httpStatusOf(error);
    if (status === 404 || status === 410) {
      setLinkError(error);
      return;
    }
    const fresh = await startQuery.refetch();
    if (fresh.data?.signed) return;
    if (fresh.data && !fresh.data.share_authorized && stage === "form") {
      showApiErrorToast(error, "Tick the authorization box first.");
      setStage("start");
      return;
    }
    setReloadMessage(getApiErrorMessage(error, "This page is out of date. Reload it."));
  };

  if (startQuery.isPending) return <LoadingCard />;
  if (startQuery.isError) {
    return <HiringLinkError error={startQuery.error} onRetry={() => startQuery.refetch()} />;
  }
  if (linkError) return <HiringLinkError error={linkError} onRetry={() => setLinkError(null)} />;

  const start = startQuery.data;
  if (signed || start.signed) {
    return (
      <ApplicationSignedCard
        carrierName={start.carrier_name}
        signedAt={signed?.signed_at ?? start.signed_at}
        message={signed?.message}
        next={signed?.next}
      />
    );
  }
  if (reloadMessage) return <ReloadCard message={reloadMessage} />;
  if (stage === "start" || !start.share_authorized) {
    return (
      <ApplicationStartCard
        token={token}
        start={start}
        onContinue={() => setStage("form")}
        onConflict={(error) => void onConflict(error)}
      />
    );
  }
  return (
    <ApplicationFormLoader
      token={token}
      start={start}
      onBackToStart={() => setStage("start")}
      onConflict={(error) => void onConflict(error)}
      onSigned={setSigned}
    />
  );
}

/** The definition and the saved draft, both before the first page renders. */
function ApplicationFormLoader({
  token,
  start,
  onBackToStart,
  onConflict,
  onSigned,
}: {
  token: string;
  start: ApplicationStart;
  onBackToStart: () => void;
  onConflict: (error: unknown) => void;
  onSigned: (result: SignedRead) => void;
}) {
  const formQuery = useApplicationFormQuery(token, true);
  const draftQuery = useApplicationDraftQuery(token, true);
  // 404 "Start your application first." — no draft behind this link yet.
  const noDraft = draftQuery.isError && httpStatusOf(draftQuery.error) === 404;

  useEffect(() => {
    if (noDraft) onBackToStart();
  }, [noDraft, onBackToStart]);

  if (formQuery.isError || (draftQuery.isError && !noDraft)) {
    const error = formQuery.error ?? draftQuery.error;
    return (
      <HiringLinkError
        error={error}
        onRetry={() => Promise.all([formQuery.refetch(), draftQuery.refetch()])}
      />
    );
  }
  if (!formQuery.data || !draftQuery.data) return <LoadingCard />;

  return (
    <ApplicationFormView
      token={token}
      carrierName={start.carrier_name}
      definition={formQuery.data}
      draft={draftQuery.data}
      onConflict={onConflict}
      onSigned={onSigned}
    />
  );
}

function LoadingCard() {
  return (
    <PublicCard className="flex justify-center py-12">
      <Spinner className="size-6 text-label-tertiary" />
    </PublicCard>
  );
}

/** "The certification text changed. Reload the page and sign again." and its kin. */
function ReloadCard({ message }: { message: string }) {
  return (
    <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">This page changed</h1>
        <p className="text-sm font-medium text-label-tertiary">{message}</p>
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={() => window.location.reload()}
        className="rounded-xl px-3"
      >
        <IconRefreshCw className="size-5" />
        Reload the page
      </Button>
    </PublicCard>
  );
}
