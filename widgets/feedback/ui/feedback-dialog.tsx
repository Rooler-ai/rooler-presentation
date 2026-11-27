"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/ui/components/dialog";
import { Label } from "@/shared/ui/components/label";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { useMe } from "@/entities/user";
import { userReportsSubmitUserReport } from "@/shared/api/generated/user-reports/user-reports";
import { recentClientErrors } from "@/shared/lib";
import { useSelectedCompanyUuids, useSingleCompanyId } from "@/shared/tenancy";
import { EntitySelect, showApiErrorToast } from "@/shared/ui";
import {
  CheckCircle2,
  Loader2,
  ImageIcon,
  UploadIcon,
  XIcon,
  AlertCircleIcon,
  FileIcon,
} from "lucide-react";
import { formatBytes, useFileUpload } from "@/shared/hooks/use-file-upload";
import { logger } from "@/shared/lib/logger";
import { getPosthogSessionId } from "@/shared/lib/posthog";

import {
  buildUserReportBody,
  collectReportContext,
  USER_REPORT_ACCEPT,
  USER_REPORT_MAX_FILE_MB,
  USER_REPORT_MAX_FILES,
  type FeedbackKind,
} from "../model/user-report";

interface FeedbackDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
}

type FeedbackType = FeedbackKind;

/**
 * Help & Feedback → Report a Bug. A report goes to the reports service
 * (`POST /user-reports`, BAC-455 — stores it with the files and the page
 * context, triages it with AI, opens the Jira bug) and nowhere else: it no
 * longer opens a PostHog Support ticket from the browser (BAC-528), so a
 * report is not a "conversation" in the person's support chat. When the team
 * answers one, staff link the report to a Support ticket on their side and the
 * reply arrives in that chat. Under several selected companies the user picks
 * the company the report is filed under (the service 422s without one).
 */
export default function FeedbackDialog({ open, onOpenChange, children }: FeedbackDialogProps) {
  const { user } = useMe();
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const [pickedCompany, setPickedCompany] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);
  const [feedbackType, setFeedbackType] = React.useState<FeedbackType>("bug");
  const [message, setMessage] = React.useState("");

  const maxSizeMB = USER_REPORT_MAX_FILE_MB;
  const maxSize = maxSizeMB * 1024 * 1024;
  const maxFiles = USER_REPORT_MAX_FILES;
  // One selected company (or the only one) files the report; several → the pick.
  const needsCompanyPick = singleCompanyId === null;
  const companyUuid = singleCompanyId ?? pickedCompany;

  const [
    { files, isDragging, errors },
    {
      handleDragEnter,
      handleDragLeave,
      handleDragOver,
      handleDrop,
      openFileDialog,
      removeFile,
      clearFiles,
      getInputProps,
    },
  ] = useFileUpload({
    accept: USER_REPORT_ACCEPT,
    maxFiles,
    maxSize,
    multiple: true,
  });

  const userName =
    user?.full_name ||
    `${user?.first_name || ""} ${user?.last_name || ""}`.trim() ||
    "Unknown User";
  const userEmail = user?.email || "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!message.trim() || (needsCompanyPick && !companyUuid)) return;

    setIsSubmitting(true);

    const context = collectReportContext({
      posthogSessionId: getPosthogSessionId(),
      clientErrors: recentClientErrors(),
    });
    const attachments = files
      .map(({ file }) => file)
      .filter((file): file is File => file instanceof File);

    try {
      await userReportsSubmitUserReport(
        buildUserReportBody({
          message,
          kind: feedbackType,
          files: attachments,
          companyUuid,
          context,
        }),
      );
    } catch (error) {
      logger.captureException(error, { source: "feedback-dialog/user-report" });
      // The service's 422 / 413 / 415 names the file or the limit.
      showApiErrorToast(error, "Could not send your feedback. Please try again.");
      return;
    } finally {
      setIsSubmitting(false);
    }

    setIsSuccess(true);
    setTimeout(() => {
      setMessage("");
      setFeedbackType("bug");
      setPickedCompany(null);
      clearFiles();
      setIsSuccess(false);
      onOpenChange?.(false);
    }, 2000);
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setIsSuccess(false);
      clearFiles();
    }
    onOpenChange?.(newOpen);
  };

  const isImageFile = (file: File | { type: string }) => {
    return file.type.startsWith("image/");
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Report a Bug</DialogTitle>
          <DialogDescription>
            Help us improve by reporting issues or suggesting features. Your feedback is sent
            directly to our team.
          </DialogDescription>
        </DialogHeader>

        {isSuccess ? (
          <div className="flex flex-col items-center justify-center py-8 space-y-3">
            <CheckCircle2 className="h-12 w-12 text-green-500" />
            <p className="text-lg font-medium">Thank you for your feedback!</p>
            <p className="text-sm text-muted-foreground">We&apos;ll review it shortly.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold">
                {userName.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{userName}</p>
                <p className="text-xs text-muted-foreground truncate">{userEmail}</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="type">Type</Label>
              <Select
                value={feedbackType}
                onValueChange={(v) => setFeedbackType(v as FeedbackType)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bug">🐛 Bug Report</SelectItem>
                  <SelectItem value="feature">✨ Feature Request</SelectItem>
                  <SelectItem value="general">💬 General Feedback</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="message">
                Message <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  feedbackType === "bug"
                    ? "Describe the bug. What happened? What did you expect?"
                    : feedbackType === "feature"
                      ? "Describe the feature you'd like to see..."
                      : "Share your thoughts with us..."
                }
                rows={4}
                required
              />
            </div>

            {needsCompanyPick ? (
              <div className="space-y-2">
                <Label htmlFor="report-company">
                  Company <span className="text-destructive">*</span>
                </Label>
                <EntitySelect
                  entityType="company"
                  value={pickedCompany}
                  onChange={setPickedCompany}
                  params={{ only: selectedCompanyUuids ?? undefined }}
                  placeholder="Which company is this about?"
                />
              </div>
            ) : null}

            <div className="space-y-2">
              <Label>Attachments</Label>

              <div
                className="relative flex min-h-32 flex-col items-center justify-center overflow-hidden rounded-xl border border-input border-dashed p-4 transition-colors has-[input:focus]:border-ring has-[input:focus]:ring-[3px] has-[input:focus]:ring-ring/50 data-[dragging=true]:bg-accent/50"
                data-dragging={isDragging || undefined}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              >
                <input {...getInputProps()} aria-label="Upload file" className="sr-only" />
                <div className="flex flex-col items-center justify-center px-4 py-2 text-center">
                  <div
                    aria-hidden="true"
                    className="mb-2 flex size-10 shrink-0 items-center justify-center rounded-full border bg-background"
                  >
                    <ImageIcon className="size-4 opacity-60" />
                  </div>
                  <p className="mb-1 font-medium text-sm">Drop your files here</p>
                  <p className="text-muted-foreground text-xs">
                    Screenshots, a screen recording, PDFs, text or logs — up to {maxFiles} files,{" "}
                    {maxSizeMB}MB each
                  </p>
                  <Button
                    type="button"
                    className="mt-3"
                    onClick={openFileDialog}
                    variant="outline"
                    size="sm"
                  >
                    <UploadIcon aria-hidden="true" className="-ms-1 opacity-60" />
                    Select files
                  </Button>
                </div>
              </div>

              {errors.length > 0 && (
                <div className="flex items-center gap-1 text-destructive text-xs" role="alert">
                  <AlertCircleIcon className="size-3 shrink-0" />
                  <span>{errors[0]}</span>
                </div>
              )}

              {files.length > 0 && (
                <div className="space-y-2">
                  {files.map((file) => (
                    <div
                      className="flex items-center justify-between gap-2 rounded-lg border bg-background p-2 pe-3"
                      key={file.id}
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="aspect-square shrink-0 rounded bg-accent flex items-center justify-center">
                          {file.preview && isImageFile(file.file) ? (
                            <Image
                              alt={file.file instanceof File ? file.file.name : file.file.name}
                              className="size-10 rounded-[inherit] object-cover"
                              src={file.preview}
                              width={40}
                              height={40}
                              unoptimized
                            />
                          ) : (
                            <div className="size-10 flex items-center justify-center">
                              <FileIcon className="size-5 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <p className="truncate font-medium text-[13px]">
                            {file.file instanceof File ? file.file.name : file.file.name}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            {formatBytes(
                              file.file instanceof File ? file.file.size : file.file.size,
                            )}
                          </p>
                        </div>
                      </div>

                      <Button
                        type="button"
                        aria-label="Remove file"
                        className="-me-2 size-8 text-muted-foreground/80 hover:bg-transparent hover:text-foreground"
                        onClick={() => removeFile(file.id)}
                        size="icon"
                        variant="ghost"
                      >
                        <XIcon aria-hidden="true" />
                      </Button>
                    </div>
                  ))}

                  {files.length > 1 && (
                    <Button type="button" onClick={clearFiles} size="sm" variant="outline">
                      Remove all files
                    </Button>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !message.trim() || (needsCompanyPick && !companyUuid)}
              >
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isSubmitting ? "Sending..." : "Send Feedback"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function useFeedbackDialog() {
  const [open, setOpen] = React.useState(false);

  return {
    open,
    setOpen,
    openDialog: () => setOpen(true),
    closeDialog: () => setOpen(false),
  };
}
