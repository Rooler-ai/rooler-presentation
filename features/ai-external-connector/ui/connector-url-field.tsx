"use client";

import { copyToClipboardWithToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconCopy06 } from "@/shared/ui/icons";

export type ConnectorUrlFieldProps = {
  url: string;
  disabled?: boolean;
  /** The "Paste this into ChatGPT or Claude…" line under the field (spec §3.1 C). */
  hint?: boolean;
};

/**
 * The connector URL people paste into ChatGPT / Claude (spec §3.1 C): a read-only
 * monospace field with a Copy button. Content only — no outer card or margins, so
 * it sits in the member card and in the admin page's section alike.
 */
export function ConnectorUrlField({ url, disabled = false, hint = true }: ConnectorUrlFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <input
          type="text"
          readOnly
          value={url}
          disabled={disabled}
          aria-label="Connector URL"
          onFocus={(event) => event.currentTarget.select()}
          className="h-9 min-w-0 flex-1 rounded-[10px] border border-line bg-surface-secondary px-3 font-mono text-sm text-label outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
        />
        <Button
          type="button"
          variant="outline"
          disabled={disabled || !url}
          onClick={() => void copyToClipboardWithToast(url, "Copied")}
        >
          <IconCopy06 className="size-4" aria-hidden="true" />
          Copy
        </Button>
      </div>
      {hint ? (
        <p className="text-xs leading-[18px] text-label-secondary">
          Paste this into ChatGPT or Claude when adding Rooler as a connector.
        </p>
      ) : null}
    </div>
  );
}
