import { Image, Video, FileText } from "lucide-react";
import type { GenericMessage } from "../model/generic-message";

/** Icon for an attachment preview by coarse file type. */
export function getFileIcon(type: string) {
  switch (type) {
    case "image":
      return <Image className="h-4 w-4" />;
    case "video":
      return <Video className="h-4 w-4" />;
    default:
      return <FileText className="h-4 w-4" />;
  }
}

/** Human-friendly timestamp: time today, "Yesterday HH:MM", else "Mon D HH:MM". */
export function formatMessageDate(date: string | Date): string {
  const messageDate = new Date(date);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (messageDate.toDateString() === today.toDateString()) {
    return messageDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  } else if (messageDate.toDateString() === yesterday.toDateString()) {
    return (
      "Yesterday " + messageDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
    );
  }
  return (
    messageDate.toLocaleDateString("en-US", { month: "short", day: "numeric" }) +
    " " +
    messageDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
  );
}

/** Display name for a generic message's sender. */
export function getSenderName(message: GenericMessage): string {
  if (message.isOutgoing) return "You";
  if (message.senderName) return message.senderName;
  if (message.senderFirstName) {
    return `${message.senderFirstName}${message.senderLastName ? " " + message.senderLastName : ""}`;
  }
  if (message.senderUsername) return `@${message.senderUsername}`;
  return "Unknown";
}

/** Single-letter avatar fallback for a generic message's sender. */
export function getAvatarInitials(message: GenericMessage): string {
  if (message.isOutgoing) return "Y";
  if (message.senderFirstName?.[0]) return message.senderFirstName[0];
  if (message.senderUsername?.[0]) return message.senderUsername[0];
  return "U";
}
