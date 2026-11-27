"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { userMessagesApi } from "../api/user-messages";
import { userMessageKeys } from "../api/query-keys";
import { parseTemplateVariables } from "../lib/template-variables";

/**
 * The user's templates, plus the system defaults.
 *
 * `include_system` is on deliberately: a user with no template of their own
 * still has one *rendering* — the system default — and showing it is what makes
 * the page explain itself instead of looking empty. `isSystemMessage` marks
 * those read-only, since the backend only lets an owner edit.
 *
 * There is at most one template per user per type, so this list is small and
 * pagination never comes into play; the limit is a guard, not a page size.
 */
export const useUserMessagesQuery = () => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: userMessageKeys.list(scopeKey, { include_system: true }),
    queryFn: () => userMessagesApi.list({ include_system: true, limit: 100 }),
    enabled: Boolean(scopeKey),
    select: (page) => page.items ?? [],
  });
};

/**
 * Variables and filters the editor may offer. Config, effectively static — and
 * `enabled` so it is only fetched when an editor is actually open.
 *
 * Parsed defensively: the endpoint is untyped in the spec, and a shape we
 * cannot read yields an empty catalog so the editor drops its picker rather
 * than advertising variables the server would reject.
 */
export const useTemplateVariablesQuery = (enabled: boolean) => {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: userMessageKeys.variables(scopeKey),
    queryFn: () => userMessagesApi.variables(),
    enabled: Boolean(enabled && scopeKey),
    staleTime: 60 * 60_000,
  });

  const catalog = useMemo(() => parseTemplateVariables(query.data), [query.data]);

  return { ...query, catalog };
};
