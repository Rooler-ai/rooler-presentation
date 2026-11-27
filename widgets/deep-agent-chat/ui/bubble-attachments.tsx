"use client";

/**
 * A message's files, each its own card next to the text bubble rather than inside it
 * (Figma 4719:94634 / 4719:94641):
 *
 * - an image — the picture at its own proportions (up to 369px wide) with an 18px
 *   radius, in a 2px card-background frame with a hairline border and a 20px radius;
 * - any other file — a 20px-radius card: a white round badge with the file glyph, the
 *   name, and its size (or "file" when the size is unknown) under it.
 *
 * A user's files line up at the right edge, above the bubble. Each opens in a new tab
 * when it has a link.
 */
import { cn } from "@/shared/lib/cn";
import { IconFile06 } from "@/shared/ui/icons";
import { formatFileSize, isImageAttachment, type BubbleAttachment } from "../lib/bubble-attachment";

function OpenLink({
  attachment,
  className,
  children,
}: {
  attachment: BubbleAttachment;
  className?: string;
  children: React.ReactNode;
}) {
  // A `data:` URL (the optimistic bubble) is shown, not opened.
  if (!attachment.url || attachment.url.startsWith("data:")) {
    return <div className={className}>{children}</div>;
  }
  return (
    <a
      href={attachment.url}
      target="_blank"
      rel="noreferrer"
      title={attachment.name}
      className={cn("cursor-pointer", className)}
    >
      {children}
    </a>
  );
}

function ImageCard({ image }: { image: BubbleAttachment }) {
  return (
    <OpenLink
      attachment={image}
      className="block max-w-full overflow-hidden rounded-[20px] border border-line bg-surface-card p-0.5"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- presigned / data URLs, not static assets */}
      <img
        src={image.url}
        alt={image.name}
        className="block h-auto max-h-80 w-auto max-w-[369px] rounded-[18px] object-cover"
      />
    </OpenLink>
  );
}

function FileCard({ file }: { file: BubbleAttachment }) {
  return (
    <OpenLink
      attachment={file}
      className="flex max-w-full items-center gap-[11px] rounded-[20px] border border-line bg-surface-card px-4 py-3"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-label">
        <IconFile06 className="size-5" />
      </span>
      <span className="flex min-w-0 flex-col text-sm/5 font-medium">
        <span className="truncate text-label">{file.name}</span>
        <span className="text-label-secondary">{formatFileSize(file.size) || "file"}</span>
      </span>
    </OpenLink>
  );
}

export function BubbleAttachments({
  attachments,
  align = "end",
}: {
  attachments: BubbleAttachment[];
  /** `end` — a user's files, at the right edge; `start` — the assistant's. */
  align?: "start" | "end";
}) {
  if (attachments.length === 0) return null;
  return (
    <div
      className={cn(
        "flex max-w-full flex-wrap items-end gap-2",
        align === "end" ? "justify-end self-end" : "justify-start self-start",
      )}
    >
      {attachments.map((attachment) =>
        isImageAttachment(attachment) ? (
          <ImageCard key={attachment.id} image={attachment} />
        ) : (
          <FileCard key={attachment.id} file={attachment} />
        ),
      )}
    </div>
  );
}
