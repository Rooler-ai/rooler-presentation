import type { PublicBinderView, PublicDocument } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconChevronRight, IconFile05, IconInfoCircle } from "@/shared/ui/icons";
import { PublicCard } from "@/shared/ui/public-page";

import { binderErrorKind, mediumHint } from "../lib/officer-view";

/**
 * The switched-on, current documents, right under the truck: the scan's
 * summary line, one list per group (each row opens the file itself in a new
 * tab) and the backend's closing note about the paper copies in the cab.
 * While the view loads or fails, the card keeps its place and says so.
 */
export function BinderDocumentsCard({
  documentsLine,
  view,
  isLoading,
  error,
  onRetry,
  isRetrying,
  pendingTypes,
  onOpen,
}: {
  documentsLine: string;
  view: PublicBinderView | undefined;
  isLoading: boolean;
  /** A view failure that is not "closed" (the page handles that one). */
  error: unknown;
  onRetry: () => unknown;
  /** The view is being fetched again — the retry stays disabled meanwhile. */
  isRetrying: boolean;
  /** The documents whose links are being fetched. */
  pendingTypes: ReadonlySet<string>;
  onOpen: (document: PublicDocument) => void;
}) {
  const groups = view?.groups.filter((group) => group.documents.length > 0) ?? [];

  return (
    <PublicCard className="flex flex-col gap-3 md:p-5" aria-labelledby="binder-documents-title">
      <div className="flex flex-col gap-0.5">
        <h2
          id="binder-documents-title"
          className="text-base leading-5.5 font-semibold text-label md:text-lg"
        >
          Documents
        </h2>
        {documentsLine ? (
          <p className="text-sm leading-5 font-medium text-label-secondary">{documentsLine}</p>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner className="size-6 text-label-tertiary" aria-label="Loading documents" />
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface-card px-4 py-6 text-center">
          <p className="text-sm font-medium text-label">
            {binderErrorKind(error) === "rate-limited"
              ? "Too many requests right now — wait a minute and try again."
              : getApiErrorMessage(error, "The documents did not load. Check your connection.")}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={onRetry}
            disabled={isRetrying}
            aria-busy={isRetrying || undefined}
            className="h-11 rounded-xl px-4"
          >
            {isRetrying ? <Spinner className="size-4" aria-hidden="true" /> : null}
            Try again
          </Button>
        </div>
      ) : groups.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface-card px-4 py-6 text-center text-sm font-medium text-label">
          No documents are shown for this truck. Ask the driver for the paper documents in the cab.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((group) => (
            <section
              key={group.key}
              className="flex flex-col gap-1.5"
              aria-labelledby={`binder-group-${group.key}`}
            >
              <h3
                id={`binder-group-${group.key}`}
                className="text-[13px] leading-4.5 font-semibold tracking-wide text-label-tertiary uppercase"
              >
                {group.title}
              </h3>
              <ul className="flex flex-col gap-1.5">
                {group.documents.map((document) => (
                  <li key={document.document_type}>
                    <DocumentRow
                      document={document}
                      isPending={pendingTypes.has(document.document_type)}
                      onOpen={onOpen}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {view?.footer ? (
        <div className="flex items-start gap-2 rounded-2xl border border-line bg-surface-card px-3 py-2.5">
          <IconInfoCircle
            className="mt-0.5 size-5 shrink-0 text-label-tertiary"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-label">{view.footer}</p>
        </div>
      ) : null}
    </PublicCard>
  );
}

function DocumentRow({
  document,
  isPending,
  onOpen,
}: {
  document: PublicDocument;
  isPending: boolean;
  onOpen: (document: PublicDocument) => void;
}) {
  const hint = mediumHint(document.medium);

  return (
    <button
      type="button"
      onClick={() => {
        if (!isPending) onOpen(document);
      }}
      aria-busy={isPending || undefined}
      className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 text-start outline-none hover:bg-surface-secondary focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <IconFile05 className="size-5 shrink-0 text-label-tertiary" aria-hidden="true" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm leading-5 font-semibold break-words text-label">
          {document.name}
        </span>
        {document.line ? (
          <span className="text-[13px] leading-4.5 font-medium text-label-secondary">
            {document.line}
          </span>
        ) : null}
        {hint ? (
          <span className="text-xs leading-4 font-medium text-label-tertiary">{hint}</span>
        ) : null}
      </span>
      {isPending ? (
        <>
          <Spinner className="size-5 shrink-0 text-label-tertiary" aria-hidden="true" />
          <span className="sr-only">Opening…</span>
        </>
      ) : (
        <IconChevronRight className="size-5 shrink-0 text-label-tertiary" aria-hidden="true" />
      )}
    </button>
  );
}
