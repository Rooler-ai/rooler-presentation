import type { ReactNode } from "react";
import { InfoIcon } from "lucide-react";
import { toast } from "sonner";

type NotifyVariant = "success" | "error" | "info";

const VARIANT_CLASSES: Record<NotifyVariant, string> = {
  success: "border-green-500/50 text-green-600",
  error: "border-red-500/50 text-red-600",
  info: "border-blue-500/50 text-blue-600",
};

/**
 * Chat-wide toast helper. Renders the shared bordered card used across the
 * Telegram/email chat UI so call sites stay one-liners instead of repeating
 * the same ~12-line `toast.custom` block.
 */
export function notifyChat(message: ReactNode, variant: NotifyVariant = "success") {
  toast.custom(() => (
    <div
      className={`rounded-md border ${VARIANT_CLASSES[variant]} px-4 py-3 bg-background shadow-lg`}
    >
      <p className="text-sm">
        <InfoIcon className="me-3 -mt-0.5 inline-flex opacity-60" size={16} aria-hidden="true" />
        {message}
      </p>
    </div>
  ));
}
