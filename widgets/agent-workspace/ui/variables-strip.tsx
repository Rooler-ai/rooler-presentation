"use client";

import { SectionCard } from "./workspace-cards";

/**
 * The `{{placeholders}}` this assistant's prompt will demand at call time.
 * The reference dashboard has no counterpart — it is ours because nothing else
 * on the page answers "what will I be asked for when I trigger this call?",
 * and a dispatcher finding that out from a failed trigger is the worst place
 * to find it out. Sits under First message, next to the prompt that declares
 * them.
 */
export function VariablesStrip({ variables }: { variables: readonly string[] }) {
  return (
    <SectionCard
      title="Required variables"
      description={
        variables.length === 0
          ? "None — this assistant runs the same script on every call."
          : "Triggering a call asks for each of these before it dials."
      }
    >
      {variables.length === 0 ? null : (
        <div className="flex flex-wrap items-center gap-1.5">
          {variables.map((v) => (
            <code
              key={v}
              className="rounded-md border border-line bg-surface-card px-1.5 py-0.5 font-mono text-xs text-label"
            >
              {`{{${v}}}`}
            </code>
          ))}
        </div>
      )}
    </SectionCard>
  );
}
