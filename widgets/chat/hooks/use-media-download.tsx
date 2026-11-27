import { useState } from "react";
import { telegramMessagingDownloadFile } from "@/shared/api/generated/telegram-messaging/telegram-messaging";
import type { TelegramSessionInfo } from "@/shared/api/generated/models";
import { showApiErrorToast } from "@/shared/ui";
import { notifyChat } from "../lib/notify";

interface UseMediaDownloadParams {
  activeSession: TelegramSessionInfo | null;
  activeChatId: number | null;
}

/**
 * Lazily downloads Telegram message media via the API, caching resolved URLs by
 * message id. `downloadMedia` returns the URL (and optionally opens it in a new
 * tab); cached entries are reused without a second request.
 */
export function useMediaDownload({ activeSession, activeChatId }: UseMediaDownloadParams) {
  const [mediaUrls, setMediaUrls] = useState<Map<number, string>>(new Map());

  const downloadMedia = async (messageId: number, openInNewTab = false) => {
    if (!activeSession || !activeChatId) {
      notifyChat(<>Unable to download: No active session or chat</>, "error");
      return undefined;
    }

    try {
      // Check if we already have the URL cached
      const cachedUrl = mediaUrls.get(messageId);
      if (cachedUrl) {
        if (openInNewTab) {
          window.open(cachedUrl, "_blank");
        }
        return cachedUrl;
      }

      // Show downloading toast only if opening in new tab
      if (openInNewTab) {
        notifyChat(<>Getting file...</>, "info");
      }

      const response = await telegramMessagingDownloadFile(
        {
          chat_id: activeChatId,
          message_id: messageId,
        },
        { session_uuid: activeSession.uuid },
      );

      // Store the URL in state
      setMediaUrls((prev) => new Map(prev).set(messageId, response.file_url));

      if (openInNewTab) {
        window.open(response.file_url, "_blank");

        // Success toast
        notifyChat(<>File opened successfully</>, "success");
      }

      return response.file_url;
    } catch (error) {
      // Reported by the interceptor; only the user-facing side is ours (F051).
      showApiErrorToast(error, "Could not get the file.");
      return undefined;
    }
  };

  return { mediaUrls, downloadMedia };
}
