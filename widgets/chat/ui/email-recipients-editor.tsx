import { X } from "lucide-react";
import { Button } from "@/shared/ui/components/button";

type Recipient = { name?: string; email: string };

/** Editable recipients for composing an email reply. */
export interface EmailRecipients {
  to: Recipient[];
  cc: Recipient[];
  bcc: Recipient[];
  from?: Recipient;
  reply_to?: Recipient[];
  subject?: string;
}

interface EmailRecipientsEditorProps {
  recipients: EmailRecipients;
  onChange: (recipients: EmailRecipients) => void;
  onClose: () => void;
}

/**
 * Collapsible To/Cc/Subject editor shown above the email composer. Recipients
 * are chips; typing an address and pressing Enter appends it.
 */
export function EmailRecipientsEditor({ recipients, onChange, onClose }: EmailRecipientsEditorProps) {
  const addOnEnter =
    (field: "to" | "cc") => (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" && e.currentTarget.value.trim()) {
        e.preventDefault();
        const email = e.currentTarget.value.trim();
        onChange({ ...recipients, [field]: [...recipients[field], { email }] });
        e.currentTarget.value = "";
      }
    };

  const removeAt = (field: "to" | "cc", index: number) => {
    onChange({ ...recipients, [field]: recipients[field].filter((_, i) => i !== index) });
  };

  return (
    <div className="mb-3 p-3 bg-muted/50 rounded-lg border">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-muted-foreground">Email Recipients</span>
        <Button variant="ghost" size="icon" className="h-5 w-5" onClick={onClose}>
          <X className="h-3 w-3" />
        </Button>
      </div>

      {/* TO field */}
      <div className="mb-2">
        <div className="flex items-start gap-2">
          <label className="text-xs font-medium text-muted-foreground w-12 pt-1.5">To:</label>
          <div className="flex-1 flex flex-wrap gap-1">
            {recipients.to.map((recipient, index) => (
              <div
                key={index}
                className="inline-flex items-center gap-1 bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs"
              >
                <span>{recipient.name || recipient.email}</span>
                <button onClick={() => removeAt("to", index)} className="hover:bg-primary/20 rounded-full p-0.5">
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
            <input
              type="email"
              placeholder="Add recipient..."
              className="flex-1 min-w-[150px] bg-transparent outline-none text-xs py-1"
              onKeyDown={addOnEnter("to")}
            />
          </div>
        </div>
      </div>

      {/* CC field */}
      <div className="mb-2">
        <div className="flex items-start gap-2">
          <label className="text-xs font-medium text-muted-foreground w-12 pt-1.5">Cc:</label>
          <div className="flex-1 flex flex-wrap gap-1">
            {recipients.cc.map((recipient, index) => (
              <div
                key={index}
                className="inline-flex items-center gap-1 bg-blue-500/10 text-blue-600 rounded-full px-2 py-0.5 text-xs"
              >
                <span>{recipient.name || recipient.email}</span>
                <button onClick={() => removeAt("cc", index)} className="hover:bg-blue-500/20 rounded-full p-0.5">
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
            <input
              type="email"
              placeholder="Add CC..."
              className="flex-1 min-w-[150px] bg-transparent outline-none text-xs py-1"
              onKeyDown={addOnEnter("cc")}
            />
          </div>
        </div>
      </div>

      {/* Subject */}
      {recipients.subject && (
        <div className="text-xs text-muted-foreground">
          <span className="font-medium">Subject:</span> {recipients.subject}
        </div>
      )}
    </div>
  );
}
