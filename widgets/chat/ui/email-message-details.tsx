import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { GenericMessage } from "../model/generic-message";

/**
 * Collapsible From/To/Cc/Bcc details for an email message. Returns null when the
 * message carries no recipient info. Owns its own open/closed state.
 */
export function EmailMessageDetails({ message }: { message: GenericMessage }) {
  const [open, setOpen] = useState(false);

  if (!message.to && !message.cc && !message.bcc) return null;

  return (
    <div className="mb-3 text-xs space-y-1">
      <button
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className="flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
      >
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <span className="font-medium">Details</span>
      </button>

      {open && (
        <div className="pl-4 space-y-1 pt-1">
          {message.from && (
            <div>
              <span className="font-medium">From: </span>
              <span>{message.from}</span>
              {message.fromEmail && ` <${message.fromEmail}>`}
            </div>
          )}
          {message.to && message.to.length > 0 && (
            <div>
              <span className="font-medium">To: </span>
              <span>{message.to.map((r) => r.name || r.email).join(", ")}</span>
            </div>
          )}
          {message.cc && message.cc.length > 0 && (
            <div>
              <span className="font-medium">CC: </span>
              <span>{message.cc.map((r) => r.name || r.email).join(", ")}</span>
            </div>
          )}
          {message.bcc && message.bcc.length > 0 && (
            <div>
              <span className="font-medium">BCC: </span>
              <span>{message.bcc.map((r) => r.name || r.email).join(", ")}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
