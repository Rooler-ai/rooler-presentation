"use client";

import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  createOnDropHandler,
  dragAndDropFeature,
  expandAllFeature,
  hotkeysCoreFeature,
  keyboardDragAndDropFeature,
  selectionFeature,
  syncDataLoaderFeature,
} from "@headless-tree/core";
import type { ItemInstance } from "@headless-tree/core";
import { AssistiveTreeDescription, useTree } from "@headless-tree/react";
import {
  RiDeleteBinLine,
  RiDownloadLine,
  RiFileLine,
  RiFileTextLine,
  RiFolderLine,
  RiFolderOpenLine,
  RiImageLine,
  RiUploadLine,
} from "@remixicon/react";
import { InfoIcon, ListCollapseIcon, ListTreeIcon, Loader2 } from "lucide-react";
import { Tree, TreeItem, TreeItemLabel } from "@/shared/ui/tree";
import { Button } from "@/shared/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { fileManagementGetFileUrl } from "@/shared/api/generated/file-management/file-management";
import { toast } from "sonner";
import { capitalize } from "@/shared/lib/format";

interface AttachmentItem {
  id: string;
  name: string;
  type: "folder" | "image" | "video" | "document";
  size?: string;
  url?: string;
  children?: string[];
  parentId?: string;
}

export interface AttachmentTreeProps {
  attachments: Array<{
    id: string;
    name: string;
    size?: string;
    type: "folder" | "image" | "video" | "document";
    url?: string;
    children?: Array<{
      id: string;
      name: string;
      size?: string;
      type: "folder" | "image" | "video" | "document";
      url?: string;
    }>;
  }>;
  onDownload?: (attachment: AttachmentItem) => void;
  onDelete?: (attachmentId: string) => void;
  onUpload?: (folderId: string) => void;
  className?: string;
  variant?: "default" | "primary";
}

const getFileIcon = (type: string, isExpanded: boolean, className: string) => {
  switch (type) {
    case "folder":
      return isExpanded ? (
        <RiFolderOpenLine className={className} />
      ) : (
        <RiFolderLine className={className} />
      );
    case "image":
      return <RiImageLine className={className} />;
    case "video":
      return <RiImageLine className={className} />;
    case "document":
      return <RiFileTextLine className={className} />;
    default:
      return <RiFileLine className={className} />;
  }
};

const formatFolderName = (name: string): string => {
  return name
    .split("_")
    .map((word) => capitalize(word))
    .join(" ");
};

const indent = 20;

/** Set `localStorage.setItem("rooler:debug:fileManager","1")` + reload to log list + tree in console. */
const FILE_MANAGER_DEBUG_KEY = "rooler:debug:fileManager";

function createAttachmentTreeItems(
  atts: AttachmentTreeProps["attachments"],
): Record<string, AttachmentItem> {
  const items: Record<string, AttachmentItem> = {
    root: {
      id: "root",
      name: "Attachments",
      type: "folder",
      children: atts.map((att) => att.id),
    },
  };

  atts.forEach((attachment) => {
    const hasChildren = attachment.children && attachment.children.length > 0;

    items[attachment.id] = {
      id: attachment.id,
      name: attachment.name,
      type: attachment.type,
      size: attachment.size,
      url: attachment.url,
      parentId: "root",
      children: hasChildren ? attachment.children!.map((child) => child.id) : undefined,
    };

    if (hasChildren) {
      attachment.children!.forEach((child) => {
        items[child.id] = {
          id: child.id,
          name: child.name,
          type: child.type,
          size: child.size,
          url: child.url,
          parentId: attachment.id,
        };
      });
    }
  });

  return items;
}

/** Stable while folder/file membership unchanged (avoids re-sync on new array refs). */
function getAttachmentsFingerprint(atts: AttachmentTreeProps["attachments"]): string {
  return JSON.stringify(
    atts.map((a) => ({
      id: a.id,
      n: a.name,
      f: (a.children ?? []).map((c) => c.id).sort(),
    })),
  );
}

type AttachmentTreeInnerProps = {
  items: Record<string, AttachmentItem>;
  className?: string;
  variant?: AttachmentTreeProps["variant"];
  onDownload?: AttachmentTreeProps["onDownload"];
  onDelete?: AttachmentTreeProps["onDelete"];
  onUpload?: AttachmentTreeProps["onUpload"];
};

function AttachmentTreeInner({
  items,
  className,
  variant = "default",
  onDownload,
  onDelete,
  onUpload,
}: AttachmentTreeInnerProps) {
  const [downloadingFiles, setDownloadingFiles] = useState<Set<string>>(new Set());
  const [deletingFiles, setDeletingFiles] = useState<Set<string>>(new Set());

  const handleDownload = async (fileId: string) => {
    setDownloadingFiles((prev) => new Set(prev).add(fileId));

    // Opened synchronously inside the click gesture (popup-blocker safe),
    // then pointed at the short-lived presigned URL once it arrives.
    const tab = window.open("", "_blank");
    try {
      const { url } = await fileManagementGetFileUrl(fileId);
      if (tab) tab.location.replace(url);
      else window.open(url, "_blank", "noopener,noreferrer");
      toast.custom(() => (
        <div className="rounded-md border border-blue-500/50 px-4 py-3 text-blue-600 bg-background shadow-lg">
          <p className="text-sm">
            <InfoIcon
              className="me-3 -mt-0.5 inline-flex opacity-60"
              size={16}
              aria-hidden="true"
            />
            You can view the file in the new tab.
          </p>
        </div>
      ));
    } catch (error: unknown) {
      tab?.close();
      // Reported by the interceptor; `getApiErrorMessage` reads the body's
      // `message` the old inline parser looked for (F050).
      showApiErrorToast(error, "Failed to get download URL. Please try again.");
    } finally {
      setDownloadingFiles((prev) => {
        const next = new Set(prev);
        next.delete(fileId);
        return next;
      });
    }
  };

  const handleDelete = async (attachmentId: string) => {
    setDeletingFiles((prev) => new Set(prev).add(attachmentId));

    try {
      if (onDelete) {
        onDelete(attachmentId);
      }
    } finally {
      setDeletingFiles((prev) => {
        const next = new Set(prev);
        next.delete(attachmentId);
        return next;
      });
    }
  };

  /** Drag-and-drop hooks call this after computing new child id lists; extend to persist order if needed. */
  const persistChildIds = useCallback(
    (_parent: ItemInstance<AttachmentItem>, _newChildIds: string[]) => {
      void _parent;
      void _newChildIds;
    },
    [],
  );

  const handleTreeDrop = useMemo(
    () => createOnDropHandler<AttachmentItem>(persistChildIds),
    [persistChildIds],
  );

  const tree = useTree<AttachmentItem>({
    rootItemId: "root",
    getItemName: (item: ItemInstance<AttachmentItem>) => item.getItemData().name,
    isItemFolder: (item: ItemInstance<AttachmentItem>) => item.getItemData().type === "folder",
    onDrop: handleTreeDrop,
    dataLoader: {
      getItem: (id: string): AttachmentItem => {
        const row = items[id];
        if (!row) {
          throw new Error(`Missing attachment item "${id}"`);
        }
        return row;
      },
      getChildren: (id: string) => items[id]?.children ?? [],
    },
    features: [
      syncDataLoaderFeature,
      selectionFeature,
      hotkeysCoreFeature,
      dragAndDropFeature,
      keyboardDragAndDropFeature,
      expandAllFeature,
    ],
  });

  const rootItems = tree.getItems();
  const root = rootItems.find((item) => item.getId() === "root");
  const rootChildren = root?.getChildren() ?? [];

  const bg = variant === "primary" ? "bg-primary/5 border-primary/10" : "bg-muted/20 border-border";

  return (
    <div className={`rounded-md border ${bg} ${className ?? ""}`}>
      <AssistiveTreeDescription tree={tree} />

      <div className="flex items-center justify-between px-3 py-2 border-b">
        <div className="flex items-center gap-2">
          <ListTreeIcon className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Attachments</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => tree.expandAll()}
            aria-label="Expand all"
          >
            <ListCollapseIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="p-2">
        <Tree tree={tree} className="flex flex-col gap-1">
          {rootChildren.map((child: ItemInstance<AttachmentItem>) => {
            const data = child.getItemData() as AttachmentItem;
            const isExpanded = child.isExpanded();
            const isFile = data.type !== "folder";
            const icon = getFileIcon(data.type, isExpanded, "h-4 w-4");
            const folderFileCount = data.type === "folder" ? (data.children?.length ?? 0) : 0;

            return (
              <TreeItem key={child.getId()} item={child} style={{ paddingLeft: indent }}>
                <TreeItemLabel className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="shrink-0">{icon}</span>
                    <span className="truncate text-sm">
                      {data.type === "folder"
                        ? `${formatFolderName(data.name)} (${folderFileCount})`
                        : data.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {data.type === "folder" && onUpload ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => onUpload(data.id)}
                        aria-label="Upload to folder"
                      >
                        <RiUploadLine className="h-4 w-4" />
                      </Button>
                    ) : null}

                    {isFile ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() =>
                          onDownload ? onDownload(data) : void handleDownload(data.id)
                        }
                        aria-label="Download file"
                        disabled={downloadingFiles.has(data.id)}
                      >
                        {downloadingFiles.has(data.id) ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <RiDownloadLine className="h-4 w-4" />
                        )}
                      </Button>
                    ) : null}

                    {onDelete ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive"
                        onClick={() => void handleDelete(data.id)}
                        aria-label="Delete"
                        disabled={deletingFiles.has(data.id)}
                      >
                        {deletingFiles.has(data.id) ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <RiDeleteBinLine className="h-4 w-4" />
                        )}
                      </Button>
                    ) : null}
                  </div>
                </TreeItemLabel>
              </TreeItem>
            );
          })}
        </Tree>
      </div>
    </div>
  );
}

export function AttachmentTree({
  attachments,
  onDownload,
  onDelete,
  onUpload,
  className,
  variant = "default",
}: AttachmentTreeProps) {
  const attachmentsFingerprint = useMemo(
    () => getAttachmentsFingerprint(attachments),
    [attachments],
  );

  const items = useMemo(
    () => createAttachmentTreeItems(attachments),
    // Same render as `attachmentsFingerprint`; `attachments` encodes in fingerprint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [attachmentsFingerprint],
  );

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.localStorage?.getItem(FILE_MANAGER_DEBUG_KEY) !== "1"
    ) {
      return;
    }
    // eslint-disable-next-line no-console -- opt-in via localStorage
    console.debug("[AttachmentTree]", {
      attachmentsLen: attachments.length,
      attachmentIds: attachments.map((a) => a.id),
      fingerprintPreview: attachmentsFingerprint.slice(0, 200),
      rootChildIds: items.root?.children ?? [],
    });
  }, [attachments, attachmentsFingerprint, items]);

  if (attachments.length === 0) {
    return (
      <Empty className={className}>
        <EmptyHeader>
          <EmptyMedia variant="icon" />
          <EmptyTitle>No attachments</EmptyTitle>
          <EmptyDescription>Upload files to keep them here.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent />
      </Empty>
    );
  }

  return (
    <AttachmentTreeInner
      key={attachmentsFingerprint}
      items={items}
      className={className}
      variant={variant}
      onDownload={onDownload}
      onDelete={onDelete}
      onUpload={onUpload}
    />
  );
}
