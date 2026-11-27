"use client";

import { useMemo } from "react";

import DOMPurify from "dompurify";

import { cn } from "@/shared/lib/cn";

import { prettifyMessageMeta } from "../../lib/prettify-message-meta";

/* Dispatch templates are free-form: most are plain text, but some are pasted
   email markup. Raw tags in the preview misrepresent what telegram/email
   clients will show, so anything that contains a tag is sanitized and rendered
   as HTML instead. */
const HTML_TAG_RE = /<\/?[a-z][a-z0-9]*(\s[^<>]*)?>/i;

const BOX_CLASS =
  "overflow-auto rounded-[10px] border border-line bg-surface-secondary p-3 text-sm leading-5 whitespace-pre-wrap text-label";

interface DispatchMessagePreviewProps {
  message: string;
  className?: string;
  /**
   * Render an editable textarea instead of a read-only block. Editing changes
   * only what is shown and copied — `POST /trips/{uuid}/dispatch` takes no
   * message body, so a send always goes out from the template. Pass this only
   * where the surface is check-and-copy, never where a Send sits.
   */
  value?: string;
  onValueChange?: (next: string) => void;
}

/**
 * The rendered dispatch message. The load's `meta` reaches us already
 * stringified into the message by the backend's renderer, as a raw
 * `{'bol': '198281', …}` blob — {@link prettifyMessageMeta} rewrites it into
 * `BOL: 198281` lines so the preview reads the way a driver would want it to.
 */
export function DispatchMessagePreview({
  message,
  className,
  value,
  onValueChange,
}: DispatchMessagePreviewProps) {
  const pretty = useMemo(() => prettifyMessageMeta(message), [message]);

  const html = useMemo(
    () =>
      HTML_TAG_RE.test(pretty)
        ? DOMPurify.sanitize(pretty, {
            ADD_ATTR: ["target"],
            FORBID_TAGS: ["script", "style", "iframe", "form", "input"],
          })
        : null,
    [pretty],
  );

  const boxClassName = cn(BOX_CLASS, className);

  /* Editable wins over the HTML render: a textarea is the only thing that can
     hold an edit, and a markup template's tags have to be visible to be edited
     at all. */
  if (onValueChange) {
    return (
      <textarea
        value={value ?? pretty}
        onChange={(event) => onValueChange(event.target.value)}
        spellCheck={false}
        aria-label="Dispatch message"
        /* `className` last so a caller's height beats this floor — twMerge
           keeps the LAST class of a conflicting pair, so appending the
           defaults after it would silently discard the override. */
        className={cn(
          BOX_CLASS,
          "min-h-40 w-full resize-y font-sans outline-none focus:border-primary",
          className,
        )}
      />
    );
  }

  if (html === null) {
    return <pre className={boxClassName}>{pretty}</pre>;
  }

  /* whitespace-pre-wrap keeps the literal newlines of the plain-text portions
     of a mixed template; block tags then only need their margins tamed so the
     two spacing sources don't stack. */
  return (
    <div
      className={cn(boxClassName, "[&_p]:my-1 [&_div]:my-1")}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
