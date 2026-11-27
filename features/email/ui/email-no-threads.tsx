"use client";

import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { logger } from "@/shared/lib";

import React, { useState } from "react";
import { Button } from "@/shared/ui/components/button";
import { Mail, Inbox } from "lucide-react";
import EmailThreadList from "./email-thread-list";
import { EmailGrantSwitcher } from "./email-grant-switcher";
import EmailSorry from "./email-sorry";
import { useCreateEmailAttribute } from "@/entities/email";
import { showEmailThreadAssociationToast } from "./email-thread-association-toast";
import { usePropagateEmailAttributeMutation } from "../hooks/use-propagate-email-attribute-mutation";
import type { EmailThread } from "@/features/email/model/thread-types";

interface EmailNoThreadsProps {
  authenticatedEmail?: string;
  grantUuid: string;
  loadUuid?: string;
  onSelectGrant?: (grantUuid: string) => void;
  onClose: () => void;
}

/**
 * Empty state component shown when email grant exists but no email threads are associated
 *
 * Displayed in email component when:
 * - User has connected email grant
 * - No email attributes associated with current context
 *
 * Shows available email threads to let user choose one to associate with the load
 */
export default function EmailNoThreads({
  authenticatedEmail,
  grantUuid,
  loadUuid,
  onSelectGrant,
  onClose,
}: EmailNoThreadsProps) {
  const [showThreadList, setShowThreadList] = useState(false);
  const [isAssociating, setIsAssociating] = useState(false);
  const propagateMutation = usePropagateEmailAttributeMutation();
  const { mutateAsync: createAttribute } = useCreateEmailAttribute();

  if (!loadUuid) {
    return <EmailSorry onClose={onClose} />;
  }

  const handleSelectThread = async (thread: EmailThread) => {
    setIsAssociating(true);

    try {
      const attributeResponse = await createAttribute({
        nylas_thread_id: thread.id,
        grant_uuid: grantUuid,
        workflow_status: "associated",
        subject: thread.subject || "",
        custom_subject: "",
        snippet: thread.snippet || "",
        load_uuid: loadUuid,
      });

      showEmailThreadAssociationToast({
        threadSubject: thread.subject || "(No Subject)",
        onPropagate: async () => {
          try {
            // Load-linked thread: the backend shares within the load's company.
            await propagateMutation.mutateAsync({ attributeUuid: attributeResponse.uuid });
          } catch (error) {
            // The MutationCache already reported the failure (F051).
            showApiErrorToast(error, "Could not share the thread association.");
          }
        },
      });

      // Close the component - parent should refresh to show the new association
      onClose();
    } catch (error: unknown) {
      // HTTP failures are already reported by the interceptor (no-op here).
      logger.captureException(error, { source: "email-no-threads/create-attribute" });
      showApiErrorToast(error, "Could not associate the email thread.");
    } finally {
      setIsAssociating(false);
    }
  };

  if (showThreadList) {
    return (
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex-1">
            <h3 className="font-semibold text-sm">Choose Email Thread</h3>
            <p className="text-xs text-muted-foreground">
              {isAssociating
                ? "Associating thread..."
                : "Select a thread to associate with this load"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <EmailGrantSwitcher selectedGrantUuid={grantUuid} onSelectGrant={onSelectGrant} />
          </div>
        </div>

        {/* Thread List */}
        <div className="flex-1 min-h-0">
          <EmailThreadList
            grantUuid={grantUuid}
            onSelectThread={handleSelectThread}
            showSearch={true}
            disabled={isAssociating}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="max-w-md text-center space-y-6">
        {/* Icon */}
        <div className="flex justify-center">
          <div className="relative">
            <div className="h-20 w-20 rounded-full bg-muted flex items-center justify-center">
              <Inbox className="h-10 w-10 text-muted-foreground" />
            </div>
            {/* Decorative background circles */}
            <div className="absolute -top-1 -right-1 h-6 w-6 rounded-full bg-green-500/10 flex items-center justify-center">
              <Mail className="h-3 w-3 text-green-600" />
            </div>
          </div>
        </div>

        {/* Heading */}
        <div className="space-y-2">
          <h3 className="text-lg font-semibold">No Email Thread Selected</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {authenticatedEmail ? (
              <>
                Connected as{" "}
                <span className="font-medium text-foreground">{authenticatedEmail}</span>. Choose an
                email thread from your inbox to associate with this load.
              </>
            ) : (
              "Choose an email thread to associate with this load."
            )}
          </p>
        </div>

        {/* Description */}
        <div className="space-y-3 text-sm text-muted-foreground">
          <div className="flex items-start gap-3 text-left p-3 bg-muted/50 rounded-lg">
            <Mail className="h-4 w-4 mt-0.5 shrink-0 text-green-600" />
            <div className="space-y-1">
              <p className="font-medium text-foreground text-xs">Link Email to Load</p>
              <p className="text-xs leading-relaxed">
                Select an existing email conversation to track communication for this load.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2">
          <Button onClick={() => setShowThreadList(true)} className="w-full">
            <Inbox className="h-4 w-4 mr-2" />
            Choose from Email Threads
          </Button>

          <Button onClick={onClose} variant="ghost" className="w-full">
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
