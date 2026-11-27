"use client";

import { useCallback, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { httpStatusOf } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

import { hiringPublicApi } from "../api/requests";
import { hiringPublicKeys } from "../api/query-keys";
import type {
  ApplicationReview,
  ApplicationStart,
  ApplicationValues,
  SignRefusal,
} from "../model/application-form";

/** Statuses that mean the link or the draft moved under the page (expired, signed, text changed). */
export const isLinkConflict = (error: unknown): boolean => {
  const status = httpStatusOf(error);
  return status === 404 || status === 409 || status === 410;
};

/**
 * "I authorize … to share my saved profile" — creates (or reuses) the draft. A
 * 409 (the share text changed, or the link was already used to sign) goes to
 * `onConflict`.
 */
export function useAuthorizeShareMutation(
  token: string,
  { onConflict }: { onConflict: (error: unknown) => void },
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["hiring-public", "application", "share"],
    mutationFn: (textVersion: string) =>
      hiringPublicApi.applications.authorizeShare(token, textVersion),
    onSuccess: () =>
      queryClient.setQueryData<ApplicationStart>(
        hiringPublicKeys.applicationStart(token),
        (old) => old && { ...old, share_authorized: true, existing_unsigned: true },
      ),
    onError: (error) => {
      if (httpStatusOf(error) === 409) {
        onConflict(error);
        return;
      }
      showApiErrorToast(error, "Could not start your application.");
    },
  });
}

/**
 * Autosave, one page per PATCH. The browser does not keep separate requests in
 * order, so the saves run one after another — a later `current_page` can never
 * be overtaken by an earlier one. `settled()` resolves once every save still out
 * has landed (failed or not); the review and the sign wait for it. `inFlight()`
 * counts the saves queued or out (the save-on-hide skips while any is).
 */
export function useApplicationAutosave(token: string) {
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const { mutateAsync, isPending } = useMutation({
    mutationKey: ["hiring-public", "application", "save"],
    mutationFn: (body: { page: number; values: ApplicationValues; current_page: number }) =>
      hiringPublicApi.applications.saveDraft(token, body),
  });

  const save = useCallback(
    (body: { page: number; values: ApplicationValues; current_page: number }) => {
      pending.current += 1;
      const run = chain.current.then(() => mutateAsync(body));
      // The chain only orders the saves: a failed one was already handed to the
      // caller (and reported by the MutationCache), so the next save still runs.
      chain.current = run.then(
        () => true,
        () => false,
      );
      void chain.current.then(() => {
        pending.current -= 1;
      });
      return run;
    },
    [mutateAsync],
  );

  const settled = useCallback(() => chain.current, []);
  const inFlight = useCallback(() => pending.current, []);

  return { save, settled, inFlight, isSaving: isPending };
}

/** CDL / medical card slot, or a page 16 supporting document. */
export function useUploadApplicationFileMutation(token: string) {
  return useMutation({
    mutationKey: ["hiring-public", "application", "upload"],
    mutationFn: ({ docType, file }: { docType: string; file: File }) =>
      hiringPublicApi.applications.upload(token, docType, file),
    onError: (error) => showApiErrorToast(error, "Could not upload the file."),
  });
}

/** The 422 a refused sign answers with: `detail` is an object in the `/review` shapes. */
const signRefusalOf = (error: unknown): SignRefusal | null => {
  if (httpStatusOf(error) !== 422) return null;
  const detail = (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail;
  if (typeof detail !== "object" || detail === null || !("missing" in detail)) return null;
  return detail as SignRefusal;
};

/** Prefix pydantic v2 puts on a validator's message. */
const VALUE_ERROR_PREFIX = "Value error, ";

/**
 * The 422 FastAPI answers for a blank typed name: `detail` is a list of
 * validation errors, one at `["body", "typed_signature"]` ("Type your full name
 * to sign."). Returns that message, or `null` for any other error.
 */
const typedNameRefusalOf = (error: unknown): string | null => {
  if (httpStatusOf(error) !== 422) return null;
  const detail = (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail;
  if (!Array.isArray(detail)) return null;
  for (const item of detail) {
    if (typeof item !== "object" || item === null) continue;
    const { loc, msg } = item as { loc?: unknown; msg?: unknown };
    if (!Array.isArray(loc) || !loc.includes("typed_signature")) continue;
    const message = typeof msg === "string" ? msg.replace(VALUE_ERROR_PREFIX, "").trim() : "";
    return message || "Type your full name to sign.";
  }
  return null;
};

/**
 * Certify and sign once the autosaves have landed. A refusal rewrites the review
 * with what still blocks it; a refused typed name goes to `onNameRefused` (shown
 * on the field, no toast); a 404 / 409 / 410 goes to `onConflict`.
 */
export function useSignApplicationMutation(
  token: string,
  {
    afterSaves,
    onConflict,
    onNameRefused,
  }: {
    afterSaves: () => Promise<unknown>;
    onConflict: (error: unknown) => void;
    onNameRefused: (message: string) => void;
  },
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["hiring-public", "application", "sign"],
    mutationFn: async ({
      certificationVersion,
      typedSignature,
    }: {
      certificationVersion: string;
      typedSignature: string;
    }) => {
      await afterSaves();
      return hiringPublicApi.applications.sign(token, certificationVersion, typedSignature);
    },
    onSuccess: (result) =>
      queryClient.setQueryData<ApplicationStart>(
        hiringPublicKeys.applicationStart(token),
        (old) => old && { ...old, signed: true, signed_at: result.signed_at },
      ),
    onError: (error) => {
      const nameRefusal = typedNameRefusalOf(error);
      if (nameRefusal) {
        onNameRefused(nameRefusal);
        return;
      }
      const refusal = signRefusalOf(error);
      if (refusal) {
        queryClient.setQueryData<ApplicationReview>(
          hiringPublicKeys.applicationReview(token),
          (old) =>
            old && {
              ...old,
              can_sign: false,
              missing_count: refusal.missing_count,
              missing: refusal.missing,
              problems: refusal.problems,
              invalid: refusal.invalid,
            },
        );
      }
      if (isLinkConflict(error)) {
        onConflict(error);
        return;
      }
      showApiErrorToast(error, "Could not sign the application.");
    },
  });
}
