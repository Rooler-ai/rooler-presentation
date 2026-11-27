"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { PublicAcceptance } from "@/shared/api/generated/models";
import { showApiErrorToast } from "@/shared/ui";

import { hiringPublicApi } from "../api/requests";
import { hiringPublicKeys } from "../api/query-keys";
import type { PublicConsentDocument, PublicConsentPacket } from "../model/consent-packet";

/*
 * Every write is optimistic: the backend answers each in seconds, and a tick that
 * waits for its read (or a sign that waits for the ticks) would freeze the page
 * that long. What must reach the backend in order is ordered here instead — the
 * browser does not keep separate requests in sequence:
 *   - a document's tick goes out after that document's read (else 422 "Scroll to the end…"),
 *     and after its previous tick;
 *   - the sign goes out after every write of the packet (else 422 "Accept N more…").
 */
const pendingWrites = new Map<string, Set<Promise<unknown>>>();
const scopeOf = (token: string, docKey: string) => `${token}\u0000${docKey}`;

function track<T>(scope: string, promise: Promise<T>): Promise<T> {
  const writes = pendingWrites.get(scope) ?? new Set<Promise<unknown>>();
  pendingWrites.set(scope, writes);
  writes.add(promise);
  const drop = () => {
    writes.delete(promise);
    if (writes.size === 0) pendingWrites.delete(scope);
  };
  promise.then(drop, drop);
  return promise;
}

const writesOf = (match: (scope: string) => boolean) =>
  [...pendingWrites].filter(([scope]) => match(scope)).flatMap(([, writes]) => [...writes]);

/** Settle (not succeed): a failed write already rolled itself back and toasted. */
const settled = (match: (scope: string) => boolean) => Promise.allSettled(writesOf(match));

const inPacket = (token: string) => (scope: string) => scope.startsWith(`${token}\u0000`);

const patchDocument = (
  packet: PublicConsentPacket | undefined,
  docKey: string,
  patch: Partial<PublicConsentDocument>,
): PublicConsentPacket | undefined =>
  packet && {
    ...packet,
    documents: packet.documents.map((doc) => (doc.doc_key === docKey ? { ...doc, ...patch } : doc)),
  };

/** Record that a document's text was seen to the end; its tick unlocks at once. */
export function useMarkConsentReadMutation(token: string) {
  const queryClient = useQueryClient();
  const key = hiringPublicKeys.consentPacket(token);

  return useMutation({
    mutationKey: ["hiring-public", "consents", "read"],
    mutationFn: ({ docKey, timeOnDocumentMs }: { docKey: string; timeOnDocumentMs: number }) =>
      track(
        scopeOf(token, docKey),
        hiringPublicApi.consents.markRead(token, docKey, timeOnDocumentMs),
      ),
    onMutate: ({ docKey }) =>
      queryClient.setQueryData<PublicConsentPacket>(key, (old) =>
        patchDocument(old, docKey, { read: true }),
      ),
    onError: (error, { docKey }) => {
      queryClient.setQueryData<PublicConsentPacket>(key, (old) =>
        patchDocument(old, docKey, { read: false }),
      );
      showApiErrorToast(error, "Could not save your progress.");
    },
  });
}

/**
 * Tick / untick a document (FCRA's state-copy box rides in `extra`). The box flips
 * at once and only that document rolls back if the backend refuses. The response
 * packet is applied only once no other write of the packet is still out — an
 * earlier answer would undo a newer optimistic tick.
 */
export function useConsentAcceptanceMutation(token: string) {
  const queryClient = useQueryClient();
  const key = hiringPublicKeys.consentPacket(token);

  return useMutation({
    mutationKey: ["hiring-public", "consents", "acceptance"],
    mutationFn: async ({ docKey, ...body }: PublicAcceptance & { docKey: string }) => {
      const scope = scopeOf(token, docKey);
      const before = settled((s) => s === scope);
      return track(
        scope,
        before.then(() => hiringPublicApi.consents.setAcceptance(token, docKey, body)),
      );
    },
    onMutate: ({ docKey, accepted, extra }) => {
      const doc = queryClient
        .getQueryData<PublicConsentPacket>(key)
        ?.documents.find((d) => d.doc_key === docKey);
      queryClient.setQueryData<PublicConsentPacket>(key, (old) =>
        patchDocument(old, docKey, {
          accepted,
          extra: extra ? { ...doc?.extra, ...extra } : doc?.extra,
        }),
      );
      return { previous: doc && { accepted: doc.accepted, extra: doc.extra } };
    },
    onSuccess: (packet) => {
      if (writesOf(inPacket(token)).length === 0) queryClient.setQueryData(key, packet);
    },
    onError: (error, { docKey }, context) => {
      const previous = context?.previous;
      if (previous) {
        queryClient.setQueryData<PublicConsentPacket>(key, (old) =>
          patchDocument(old, docKey, previous),
        );
      }
      showApiErrorToast(error, "Could not save your answer.");
    },
  });
}

/** Sign every accepted document once the ticks have landed; the page then shows the signed state. */
export function useSignConsentsMutation(token: string) {
  const queryClient = useQueryClient();
  const key = hiringPublicKeys.consentPacket(token);

  return useMutation({
    mutationKey: ["hiring-public", "consents", "sign"],
    mutationFn: async () => {
      await settled(inPacket(token));
      return hiringPublicApi.consents.sign(token);
    },
    onSuccess: (result) =>
      queryClient.setQueryData<PublicConsentPacket>(
        key,
        (old) => old && { ...old, signed_at: result.signed_at, can_sign: false },
      ),
    onError: (error) => showApiErrorToast(error, "Could not sign the documents."),
  });
}
