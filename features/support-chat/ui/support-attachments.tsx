import { Spinner } from "@/shared/ui/components/spinner";
import { IconFile06, IconXClose } from "@/shared/ui/icons";

import type { ComposerAttachment } from "../hooks/use-support-attachments";
import type { SupportAttachment } from "../model/support-attachments";

/**
 * The files of a sent message, under its text: each opens its link outside the
 * app. A wash of the bubble's own text colour, so it reads on both sides of
 * the thread and on every appearance.
 */
export function MessageAttachments({ attachments }: { attachments: readonly SupportAttachment[] }) {
  if (attachments.length === 0) return null;
  return (
    <ul className="space-y-1" aria-label="Attached files">
      {attachments.map((file) => (
        <li key={file.url}>
          <a
            href={file.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-lg bg-current/10 px-2.5 py-1.5 transition-colors hover:bg-current/15 focus-visible:ring-2 focus-visible:ring-current/50 focus-visible:outline-none"
          >
            <IconFile06 className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium" title={file.name}>
              {file.name}
            </span>
            <span className="shrink-0 text-[11px] opacity-80">{file.size}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** The files picked for the message being written, above its text: each can be taken back. */
export function ComposerAttachments({
  items,
  onRemove,
}: {
  items: readonly ComposerAttachment[];
  onRemove: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5 pb-2" aria-label="Files to send">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-surface-secondary py-1 pr-1 pl-2 text-xs text-label"
        >
          {item.uploading ? (
            <Spinner className="size-3.5 shrink-0 text-label-secondary" aria-label="Uploading" />
          ) : (
            <IconFile06 className="size-3.5 shrink-0 text-label-secondary" aria-hidden />
          )}
          <span className="max-w-40 truncate font-medium" title={item.name}>
            {item.name}
          </span>
          <span className="shrink-0 text-label-secondary">{item.size}</span>
          <button
            type="button"
            onClick={() => onRemove(item.id)}
            aria-label={`Remove ${item.name}`}
            className="flex size-5 shrink-0 items-center justify-center rounded text-label-secondary transition-colors hover:bg-surface-tertiary hover:text-label focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <IconXClose className="size-3.5" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
