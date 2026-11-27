import { User, Users, Hash } from "lucide-react";
import type { EnrichedDialogResult as TelegramDialog } from "@/shared/api/generated/models";

/** Display name for a Telegram dialog (user full name / username / title). */
export function getDialogName(dialog: TelegramDialog): string {
  if (dialog.type === "user") {
    return (
      [dialog.first_name, dialog.last_name].filter(Boolean).join(" ") ||
      dialog.username ||
      "Unknown"
    );
  }
  return dialog.title || "Unknown";
}

/** Avatar initials for a Telegram dialog. */
export function getDialogInitials(dialog: TelegramDialog): string {
  const name = getDialogName(dialog);
  const parts = name.split(" ");
  if (parts.length >= 2) return (parts[0]?.[0] || "") + (parts[1]?.[0] || "");
  return name.slice(0, 2).toUpperCase();
}

/** Small type icon (user / group / channel) for a Telegram dialog. */
export function getDialogIcon(type: TelegramDialog["type"]) {
  switch (type) {
    case "user":
      return <User className="h-3 w-3" />;
    case "group":
      return <Users className="h-3 w-3" />;
    case "channel":
      return <Hash className="h-3 w-3" />;
    default:
      return null;
  }
}
