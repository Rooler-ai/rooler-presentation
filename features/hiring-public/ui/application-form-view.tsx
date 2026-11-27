"use client";

import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import type { SignedRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { IconArrowRight, IconChevronLeft } from "@/shared/ui/icons";

import { hiringPublicApi } from "../api/requests";
import { isLinkConflict, useApplicationAutosave } from "../hooks/use-application-mutations";
import { useSaveOnHide } from "../hooks/use-save-on-hide";
import {
  RESTRICTED_KEYS,
  hasUnsentChanges,
  isSensitiveField,
  last4Key,
  last4Of,
  pagePayload,
  pageStateOf,
  payloadSignature,
  slotDocTypes,
  toFormValues,
  topLevelInputs,
  uploadsOf,
  type ApplicationDraft,
  type ApplicationDraftSaved,
  type ApplicationUpload,
  type ApplicationValues,
  type FormDefinitionRead,
} from "../model/application-form";
import { ApplicationPageBar } from "./application-page-bar";
import { ApplicationPageFields, type ApplicationUploads } from "./application-page-fields";
import { ApplicationReviewCard } from "./application-review-card";
import { PublicCard } from "@/shared/ui/public-page";

type View = number | "review";

/**
 * The 16-page form, one page at a time, then "Review and sign". The form holds
 * every answer (one react-hook-form instance; the server validates, so there is
 * no resolver). Leaving a page — Back / Next, the page bar, "I'll finish this
 * later", Review — autosaves it (`PATCH …/draft` with the page's values and the
 * page to resume at); the field errors it returns land inline and never block.
 * Hiding the page (tab switched or closed) sends the open page's unsent answers
 * with a `keepalive` request — see `saveOnExit`.
 */
export function ApplicationFormView({
  token,
  carrierName,
  definition,
  draft,
  onConflict,
  onSigned,
}: {
  token: string;
  carrierName: string;
  definition: FormDefinitionRead;
  draft: ApplicationDraft;
  onConflict: (error: unknown) => void;
  onSigned: (result: SignedRead) => void;
}) {
  const pageCount = definition.pages.length;
  const [defaultValues] = useState(() => toFormValues(definition, draft.values));
  const form = useForm<ApplicationValues>({ defaultValues });
  const values = useWatch({ control: form.control }) as ApplicationValues;
  const [view, setView] = useState<View>(() =>
    Math.min(Math.max(draft.current_page ?? 1, 1), pageCount),
  );
  const [visited, setVisited] = useState<ReadonlySet<number>>(() => new Set(draft.visited));
  const [last4, setLast4] = useState(() => last4Of(definition, draft.values));
  const [restrictedAnswered, setRestrictedAnswered] = useState<readonly string[]>(
    draft.restricted_answered,
  );
  const [uploads, setUploads] = useState<ApplicationUploads>(() => uploadsOf(draft.values));
  const [slotTypes] = useState(() => slotDocTypes(definition));
  const [savedNote, setSavedNote] = useState(false);
  const autosave = useApplicationAutosave(token);
  /** Pages whose last save failed — re-sent with the next save. */
  const unsaved = useRef(new Set<number>());
  /**
   * Per page, the fingerprint of the last payload sent (a normal save or the
   * save-on-hide), seeded with what the draft already holds — the hidden-page
   * save sends only a page that differs. A failed send drops the entry.
   */
  const [sentLog] = useState(
    () =>
      new Map(
        definition.pages.map((page) => [
          page.number,
          payloadSignature(pagePayload(page, defaultValues)),
        ]),
      ),
  );

  const pageStates = definition.pages.map((page) =>
    pageStateOf(page, values, { last4, restrictedAnswered }, visited.has(page.number)),
  );

  const applySaved = (
    pageNumber: number,
    sent: ApplicationValues,
    saved: ApplicationDraftSaved,
  ) => {
    const page = definition.pages.find((candidate) => candidate.number === pageNumber);
    if (!page) return;
    for (const key of Object.keys(sent)) form.clearErrors(key);
    for (const [key, message] of Object.entries(saved.errors)) {
      form.setError(key, { type: "server", message });
    }
    const cleared: string[] = [];
    for (const field of topLevelInputs(page)) {
      const typed = sent[field.key];
      if (!isSensitiveField(field) || typeof typed !== "string" || saved.errors[field.key]) {
        continue;
      }
      // The save answers with `<key>_last4` of the number it stored. Until it
      // does (an older backend), the typed number stays in the box.
      const fromServer = saved.values[last4Key(field.key)];
      if (typeof fromServer !== "string" || !fromServer) continue;
      setLast4((old) => ({ ...old, [field.key]: fromServer }));
      if (form.getValues(field.key) === typed) {
        form.setValue(field.key, "");
        cleared.push(field.key);
      }
    }
    // An emptied number box no longer goes out — the page is still as sent.
    if (cleared.length && sentLog.get(pageNumber) === payloadSignature(sent)) {
      const rest = Object.fromEntries(
        Object.entries(sent).filter(([key]) => !cleared.includes(key)),
      );
      sentLog.set(pageNumber, payloadSignature(rest));
    }
    const restricted = Object.keys(sent).filter(
      (key) => RESTRICTED_KEYS.has(key) && !saved.errors[key],
    );
    if (restricted.length) {
      setRestrictedAnswered((old) => [...new Set([...old, ...restricted])]);
    }
  };

  /**
   * Save one page (and any page whose save failed before), in order. Resolves
   * `true` when every save landed; a failure is already shown (one toast, or the
   * page's conflict handling) when it resolves `false`.
   */
  const savePage = async (pageNumber: number, resumeAt: number): Promise<boolean> => {
    setVisited((old) => new Set(old).add(pageNumber));
    const pages = [...new Set([...unsaved.current, pageNumber])];
    const failures = await Promise.all(
      pages.map(async (number) => {
        const page = definition.pages.find((candidate) => candidate.number === number);
        if (!page) return null;
        const sent = pagePayload(page, form.getValues());
        sentLog.set(number, payloadSignature(sent));
        return autosave.save({ page: number, values: sent, current_page: resumeAt }).then(
          (saved) => {
            unsaved.current.delete(number);
            applySaved(number, sent, saved);
            return null;
          },
          (error: unknown) => {
            unsaved.current.add(number);
            sentLog.delete(number);
            return { error };
          },
        );
      }),
    );
    const errors = failures.flatMap((failure) => (failure ? [failure.error] : []));
    const conflict = errors.find(isLinkConflict);
    if (conflict) onConflict(conflict);
    else if (errors.length) {
      showApiErrorToast(errors[0], "Could not save your answers. They are kept here.");
    }
    return errors.length === 0;
  };

  /**
   * The page is being hidden (tab switched, app backgrounded, tab closed): send
   * the open page's unsent answers as a `keepalive` PATCH, the body the normal
   * save would send. Skipped while any normal save is queued or out — that save
   * carries the page's answers already (leaving a page or "finish later" saves
   * it), and a keepalive racing it could land first and then be overwritten by
   * the older answers. The page counts as sent at once; if the page is still
   * alive and the request fails, it is marked unsaved for the next save.
   */
  const saveOnExit = () => {
    if (typeof view !== "number" || autosave.inFlight() > 0) return;
    const page = definition.pages.find((candidate) => candidate.number === view);
    if (!page) return;
    const sent = pagePayload(page, form.getValues());
    if (!hasUnsentChanges(sent, sentLog.get(view))) return;
    const pageNumber = view;
    sentLog.set(pageNumber, payloadSignature(sent));
    const failed = () => {
      unsaved.current.add(pageNumber);
      sentLog.delete(pageNumber);
    };
    hiringPublicApi.applications
      .saveDraftOnExit(token, { page: pageNumber, values: sent, current_page: pageNumber })
      .then(async (response) => {
        if (!response.ok) {
          failed();
          return;
        }
        unsaved.current.delete(pageNumber);
        setVisited((old) => new Set(old).add(pageNumber));
        applySaved(pageNumber, sent, (await response.json()) as ApplicationDraftSaved);
      })
      .catch((error: unknown) => {
        failed();
        logger.captureException(error, { source: "hiring-public/application-save-on-exit" });
      });
  };
  useSaveOnHide(saveOnExit);

  const go = (target: View) => {
    if (typeof view === "number") {
      const resumeAt = typeof target === "number" ? target : view;
      void savePage(view, resumeAt);
    }
    setSavedNote(false);
    setView(target);
    window.scrollTo({ top: 0 });
  };

  const finishLater = async () => {
    if (typeof view !== "number") return;
    if (await savePage(view, view)) setSavedNote(true);
  };

  const uploaded = (upload: ApplicationUpload) =>
    setUploads((old) =>
      slotTypes.has(upload.doc_type)
        ? { ...old, slots: { ...old.slots, [upload.doc_type]: upload } }
        : { ...old, supporting: [...old.supporting, upload] },
    );

  const page =
    typeof view === "number" ? definition.pages.find((p) => p.number === view) : undefined;

  return (
    <>
      <div className="flex flex-col px-3 md:px-0">
        <div className="flex items-center justify-between gap-3 text-[13px] font-medium text-label-tertiary">
          <span className="min-w-0 truncate">Driver application for {carrierName}</span>
          <span className="shrink-0">
            {typeof view === "number" ? `Page ${view} of ${pageCount}` : "Review"}
          </span>
        </div>
        <ApplicationPageBar
          pages={pageStates}
          current={typeof view === "number" ? view : null}
          onSelect={go}
        />
      </div>

      {view === "review" ? (
        <ApplicationReviewCard
          token={token}
          carrierName={carrierName}
          afterSaves={autosave.settled}
          onJump={go}
          onBack={() => go(pageCount)}
          onConflict={onConflict}
          onSigned={onSigned}
        />
      ) : page ? (
        <Form {...form}>
          <PublicCard className="flex flex-col gap-4 p-4 md:p-6">
            <div className="flex flex-col gap-1">
              <h1 className="text-xl leading-6.5 font-semibold text-label">{page.title}</h1>
              {page.intro ? (
                <p className="text-sm font-medium text-label-tertiary">{page.intro}</p>
              ) : null}
            </div>
            <ApplicationPageFields
              token={token}
              page={page}
              last4={last4}
              restrictedAnswered={restrictedAnswered}
              uploads={uploads}
              onUploaded={uploaded}
            />
          </PublicCard>

          <div className="flex flex-col gap-2 px-3 md:px-0">
            <div className="flex items-center justify-between gap-2">
              {page.number > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => go(page.number - 1)}
                  className="h-12 rounded-full px-4 text-label-secondary hover:bg-surface"
                >
                  <IconChevronLeft className="size-5" />
                  Back
                </Button>
              ) : (
                <span />
              )}
              <Button
                type="button"
                onClick={() => go(page.number < pageCount ? page.number + 1 : "review")}
                className="h-12 rounded-full px-6 text-base font-semibold shadow-none"
              >
                {page.number < pageCount ? "Continue" : "Review and sign"}
                <IconArrowRight className="size-5" />
              </Button>
            </div>
            <p className="text-center text-[13px] font-medium text-label-tertiary sm:text-right">
              {autosave.isSaving ? "Saving…" : "Your progress saves automatically"}
            </p>
            <div className="flex flex-col items-center gap-1">
              <Button
                type="button"
                variant="link"
                onClick={() => void finishLater()}
                className="h-11 text-sm text-label-tertiary underline"
              >
                I&apos;ll finish this later
              </Button>
              {savedNote ? (
                <p role="status" className="text-center text-[13px] font-medium text-accent-green">
                  Saved. Open the same link any time to pick up where you left off.
                </p>
              ) : null}
            </div>
          </div>
        </Form>
      ) : null}
    </>
  );
}
