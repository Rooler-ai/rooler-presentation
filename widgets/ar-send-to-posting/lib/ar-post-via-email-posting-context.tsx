"use client";

import * as React from "react";

import {
  usePostArBatchMutation,
  usePostArBatchViaEmailMutation,
} from "@/features/accounting/ar";

type ArPostingWidgetContextValue = {
  postViaEmail: ReturnType<typeof usePostArBatchViaEmailMutation>;
  postDirect: ReturnType<typeof usePostArBatchMutation>;
};

const ArPostingWidgetContext =
  React.createContext<ArPostingWidgetContextValue | null>(null);

/** Shared posting mutations for Send to Posting (streams via global `ARBatchTaskSync`). */
export function ArPostViaEmailPostingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const postViaEmail = usePostArBatchViaEmailMutation();
  const postDirect = usePostArBatchMutation();

  const value = React.useMemo(
    (): ArPostingWidgetContextValue => ({
      postViaEmail,
      postDirect,
    }),
    [postViaEmail, postDirect],
  );

  return (
    <ArPostingWidgetContext.Provider value={value}>
      {children}
    </ArPostingWidgetContext.Provider>
  );
}

function useArPostingWidget(): ArPostingWidgetContextValue {
  const ctx = React.useContext(ArPostingWidgetContext);
  if (!ctx) {
    throw new Error(
      "useArPostingWidget must be used within ArPostViaEmailPostingProvider",
    );
  }
  return ctx;
}

export type ArPostViaEmailPostingContextValue =
  ArPostingWidgetContextValue["postViaEmail"];

export function useArPostViaEmailPosting(): ArPostViaEmailPostingContextValue {
  return useArPostingWidget().postViaEmail;
}

export function useArPostViaIntegrationPosting(): ReturnType<
  typeof usePostArBatchMutation
> {
  return useArPostingWidget().postDirect;
}
