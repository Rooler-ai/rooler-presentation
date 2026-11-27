"use client";

import { RoolerLoader } from "@/shared/ui";
import { IconCheckCircle } from "@/shared/ui/icons";

import { useDocumentRequestsQuery } from "../hooks/use-document-requests";
import { allReceived, isInfoKind, type DocumentRequestPage } from "../model/document-requests";
import { DocumentRequestCardHead } from "./document-request-card-head";
import { DocumentRequestFileCard } from "./document-request-file-card";
import { DocumentRequestInfoCard } from "./document-request-info-card";
import { HiringLinkError } from "./hiring-link-error";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * What the office asked a pre-hire person for (`/hiring/documents/{token}`): a
 * card per open request — a photo / file, or typed answers — each sent on its
 * own. Unauthenticated: the link token is the credential.
 */
export function DocumentRequestsPage({ token }: { token: string }) {
  const query = useDocumentRequestsQuery(token);

  // Like the consent page: the loading frame covers the shell's wordmark card too.
  if (query.isPending) return <RoolerLoader className="fixed inset-0 z-50" />;
  if (query.isError) return <HiringLinkError error={query.error} onRetry={() => query.refetch()} />;

  const page = query.data;
  if (allReceived(page)) return <DocumentRequestsDoneCard page={page} />;

  const open = page.requests.filter((request) => request.status !== "received").length;

  return (
    <>
      <PublicCard className="flex flex-col gap-0.5 md:gap-0">
        <h1 className="text-base leading-5.5 font-semibold text-label md:text-xl md:leading-6.5">
          Documents for {companyOf(page)}
        </h1>
        <p className="text-[13px] leading-4.5 font-medium text-label-tertiary md:text-sm md:leading-5">
          {page.person_first_name ? `Hi ${page.person_first_name}, ` : "Hi, "}
          {companyOf(page)} asked you for {open === 1 ? "one thing" : `${open} things`}. Send each
          one below — you can take a photo with your phone.
        </p>
      </PublicCard>
      {page.requests.map((request) =>
        request.accepts_file ? (
          <DocumentRequestFileCard key={request.uuid} token={token} request={request} />
        ) : isInfoKind(request.doc_kind) ? (
          <DocumentRequestInfoCard
            key={request.uuid}
            token={token}
            request={request}
            kind={request.doc_kind}
          />
        ) : (
          // A kind this page does not know yet: name it rather than hide it.
          <DocumentRequestCardHead key={request.uuid} request={request}>
            <p className="text-sm font-medium text-label-tertiary">
              This can&apos;t be sent from this page. Contact {companyOf(page)} about it.
            </p>
          </DocumentRequestCardHead>
        ),
      )}
    </>
  );
}

const companyOf = (page: DocumentRequestPage) => page.company_name || "the company";

/** Everything sent — right after the last send, and on any later visit to the link. */
function DocumentRequestsDoneCard({ page }: { page: DocumentRequestPage }) {
  return (
    <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card text-accent-green">
        <IconCheckCircle className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">
          Thanks — {companyOf(page)} has everything they asked for.
        </h1>
        <p className="text-sm font-medium text-label-tertiary">
          You can close this page. If they need anything else, they will send you a new link.
        </p>
      </div>
    </PublicCard>
  );
}
