"use client";

import { useRef, useState } from "react";

import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";

interface TelegramTermsProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onAccept: () => void;
  onCancel: () => void;
  /** Acceptance is being recorded on the server — keeps the click from repeating. */
  isAccepting?: boolean;
}

export default function TelegramTerms({
  isOpen,
  onOpenChange,
  onAccept,
  onCancel,
  isAccepting = false,
}: TelegramTermsProps) {
  const [hasReadToBottom, setHasReadToBottom] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  const handleScroll = () => {
    const content = contentRef.current;
    if (!content) return;

    const scrollPercentage = content.scrollTop / (content.scrollHeight - content.clientHeight);
    if (scrollPercentage >= 0.99 && !hasReadToBottom) {
      setHasReadToBottom(true);
    }
  };

  const handleAccept = () => {
    // Parent advances stage or unmounts; do not call onOpenChange(false) here — that runs "dismiss" handlers (e.g. back to list) and breaks accept flow.
    onAccept();
  };

  const handleCancel = () => {
    onCancel();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-0 p-0 sm:max-h-[min(640px,80vh)] sm:max-w-lg [&>button:last-child]:top-3.5">
        <DialogHeader className="contents space-y-0 text-left">
          <DialogTitle className="border-b px-6 py-4 text-base">
            Telegram Terms & Conditions
          </DialogTitle>
          <div ref={contentRef} onScroll={handleScroll} className="overflow-y-auto">
            <DialogDescription asChild>
              <div className="px-6 py-4">
                <div className="[&_strong]:text-foreground space-y-4 [&_strong]:font-semibold">
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <p>
                        <strong>Telegram Integration Agreement</strong>
                      </p>
                      <p>
                        By using our Telegram integration feature, you agree to connect your
                        Telegram account with our service. This allows you to receive notifications
                        and communicate through the Telegram platform.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <p>
                        <strong>Data Usage and Privacy</strong>
                      </p>
                      <p>
                        We will only access your Telegram username and basic profile information
                        necessary for communication. We do not store your personal messages or
                        sensitive data. All communication through Telegram follows Telegram&apos;s
                        own privacy policies.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <p>
                        <strong>Account Linking</strong>
                      </p>
                      <p>
                        You can unlink your Telegram account at any time through your profile
                        settings. Unlinking will stop all notifications and communication through
                        Telegram but will not affect your main account with our service.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <p>
                        <strong>Service Availability</strong>
                      </p>
                      <p>
                        Telegram integration depends on Telegram&apos;s service availability. We are
                        not responsible for any downtime or issues with Telegram&apos;s platform
                        that may affect message delivery or communication.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <p>
                        <strong>Communication Guidelines</strong>
                      </p>
                      <ul className="list-disc pl-6">
                        <li>Keep communications professional and respectful</li>
                        <li>Do not share sensitive or confidential information</li>
                        <li>Report any inappropriate messages to our support team</li>
                        <li>Follow Telegram&apos;s community guidelines</li>
                      </ul>
                    </div>

                    <div className="space-y-1">
                      <p>
                        <strong>Notification Settings</strong>
                      </p>
                      <p>
                        You can control what notifications you receive through Telegram in your
                        notification preferences. We recommend reviewing these settings to ensure
                        you receive relevant updates while avoiding spam.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <p>
                        <strong>Support and Issues</strong>
                      </p>
                      <p>
                        If you experience any issues with the Telegram integration, please contact
                        our support team. We will help resolve connectivity issues and guide you
                        through any troubleshooting steps.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <p>
                        <strong>Terms Modification</strong>
                      </p>
                      <p>
                        These terms may be updated as we improve our Telegram integration. You will
                        be notified of any significant changes and may need to accept updated terms
                        to continue using the service.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </DialogDescription>
          </div>
        </DialogHeader>
        <DialogFooter className="border-t px-6 py-4 sm:items-center">
          {!hasReadToBottom && (
            <span className="text-muted-foreground grow text-xs max-sm:text-center">
              Read all terms before accepting.
            </span>
          )}
          <Button type="button" variant="outline" onClick={handleCancel} disabled={isAccepting}>
            Cancel
          </Button>
          <Button type="button" disabled={!hasReadToBottom || isAccepting} onClick={handleAccept}>
            {isAccepting ? "Saving…" : "I agree"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
