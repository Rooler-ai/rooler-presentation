"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";

import type { ConnectionRead } from "../api/integrations-requests";
import { useUpdateConnectionMutation } from "../hooks";
import { resolveIntegrationsError } from "../lib/errors";

interface RenameConnectionDialogProps {
  connection: ConnectionRead;
  onOpenChange: (open: boolean) => void;
}

export function RenameConnectionDialog({ connection, onOpenChange }: RenameConnectionDialogProps) {
  const [label, setLabel] = useState(connection.label ?? "");
  const mutation = useUpdateConnectionMutation();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await mutation.mutateAsync({
        uuid: connection.uuid,
        payload: { label: label.trim() || null },
      });
      toast.success("Connection renamed");
      onOpenChange(false);
    } catch (error) {
      showErrorToast(resolveIntegrationsError(error, "Failed to rename connection"));
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rename connection</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="rename-label">Label</Label>
            <Input
              id="rename-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={connection.provider_display_name}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
