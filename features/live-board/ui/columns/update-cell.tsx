"use client";

import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import * as React from "react";
import { toast } from "sonner";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/kibo-ui/spinner";
import { emailUpdatesSendLoadEmailUpdate } from "@/shared/api/generated/email-updates/email-updates";
import { useEmailAttributesForLoad } from "../../hooks/use-email-attributes-for-load";
import type { Dispatch } from "../../model/dispatch";

interface UpdateCellProps {
  row: { original: Dispatch };
}

export const UpdateCell = ({ row }: UpdateCellProps) => {
  const { loadId } = row.original;
  const emailAttrs = useEmailAttributesForLoad(loadId);
  const [isLoading, setIsLoading] = React.useState(false);
  const hasEmail = emailAttrs.length > 0;
  const canSend = useCan(PERMISSIONS.EMAIL_SEND);
  const disabled = !loadId || !hasEmail || isLoading || !canSend;

  const handleSend = async () => {
    if (!loadId || !hasEmail || !canSend) return;
    setIsLoading(true);
    try {
      const result = await emailUpdatesSendLoadEmailUpdate(loadId);
      toast.success(result.message || "Location update sent");
    } catch (error) {
      // Reported by the interceptor; `getApiErrorMessage` reads the FastAPI
      // `detail` (string or `[{ msg }]`) the old inline parser did (F050).
      showApiErrorToast(error, "Failed to send update");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={(event) => {
        event.stopPropagation();
        void handleSend();
      }}
      disabled={disabled}
      className="h-7 px-2"
    >
      {isLoading ? <Spinner className="h-3 w-3" /> : "Send"}
    </Button>
  );
};
