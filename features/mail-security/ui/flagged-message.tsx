import { cn } from "@/shared/lib/cn";
import { IconFlag02 } from "@/shared/ui/icons";

/**
 * A flagged message shown as evidence — the digest's example and an advisory's
 * "what it looked like": the subject, who it claimed to be from, the domain and
 * links as text (defanged by the backend, never clickable), and why it was
 * flagged. Every part is optional; a card with nothing to show is not drawn.
 */
export function FlaggedMessage({
  subject,
  senderName,
  senderDomain,
  links = [],
  reasons = [],
  className,
}: {
  subject?: string | null;
  senderName?: string | null;
  senderDomain?: string | null;
  links?: readonly string[];
  reasons?: readonly string[];
  className?: string;
}) {
  if (!subject && !senderName && !senderDomain && !links.length && !reasons.length) return null;

  return (
    <div className={cn("overflow-hidden rounded-xl border border-line bg-surface", className)}>
      <div className="flex flex-col gap-1 px-4 py-3">
        <p className="text-sm leading-5 font-medium break-words text-label">
          {subject || "(No subject)"}
        </p>
        <p className="text-sm leading-5 break-words text-label-secondary">
          From {senderName || "an unknown sender"}
          {senderDomain ? (
            <>
              {" · "}
              <span className="font-mono text-xs break-all text-label">{senderDomain}</span>
            </>
          ) : null}
        </p>
        {links.length > 0 ? (
          <ul className="mt-1 flex flex-col gap-0.5">
            {links.map((link, index) => (
              <li
                key={`${index}-${link}`}
                className="font-mono text-xs leading-5 break-all text-label-secondary"
              >
                {link}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {reasons.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-line bg-surface-secondary px-4 py-3">
          <p className="text-xs leading-4 font-medium text-label-secondary">Why it was flagged</p>
          <ul className="flex flex-col gap-1.5">
            {reasons.map((reason, index) => (
              <li key={`${index}-${reason}`} className="flex gap-2 text-sm leading-5 text-label">
                <IconFlag02 aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-red" />
                <span className="min-w-0 break-words">{reason}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
