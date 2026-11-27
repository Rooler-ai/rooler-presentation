"use client";

import { useRef, useState } from "react";
import { Lock } from "lucide-react";
import { AssistiveTreeDescription, useTree } from "@headless-tree/react";
import { asyncDataLoaderFeature, hotkeysCoreFeature, selectionFeature } from "@headless-tree/core";
import type { ItemInstance, TreeInstance } from "@headless-tree/core";
import { useQueryClient } from "@tanstack/react-query";

import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import type { CompanyFolderRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconBuilding07, IconEdit02, IconFolder, IconPlus, IconTrash01 } from "@/shared/ui/icons";
import { Tree } from "@/shared/ui/tree";

import { companyFoldersApi } from "../api/company-folders";
import { companyFoldersKeys } from "../api/query-keys";
import { useDeleteCompanyFolderMutation } from "../hooks/use-company-folder-mutations";
import {
  useCompanyFolderDetailQuery,
  useCompanyRootFoldersQuery,
} from "../hooks/use-company-folders-query";
import { ownerTypeLabel, type CompanyFolderOwnerType } from "../model/owner-types";
import {
  CompanyFolderFormDialog,
  type CompanyFolderFormTarget,
} from "./company-folder-form-dialog";
import { FOLDER_ROW_INDENT, FolderRow } from "./folder-row";

/**
 * Which company a custom folder belongs to — shown only while the page spans
 * several companies (the list covers the whole selection); under one company
 * every custom row is that company's, so the badge would be noise.
 */
function FolderCompanyBadge({ name }: { name: string }) {
  return (
    <span
      className="inline-flex h-5 max-w-40 shrink-0 items-center gap-1 rounded-md bg-surface-secondary px-1.5 text-[11px] font-medium text-label-secondary"
      title={`Belongs to ${name}`}
    >
      <IconBuilding07 className="size-3 shrink-0" aria-hidden />
      <span className="truncate">{name}</span>
    </span>
  );
}

/** Virtual container the real root-level folders sit under — never rendered. */
const ROOT_ID = "__root__";

const rootFolder = (): CompanyFolderRead => ({
  uuid: ROOT_ID,
  name: "Company Folders",
  parent_uuid: null,
  full_path: "/",
  is_root: true,
  is_subfolder_creation_allowed: true,
  can_create_subfolders: true,
  created_at: "",
  updated_at: "",
});

interface CompanyFolderTreeInnerProps {
  /** Document category this tree manages (BAC-380). */
  ownerType: CompanyFolderOwnerType;
  onAddSubfolder: (parent: CompanyFolderRead) => void;
  onRename: (folder: CompanyFolderRead) => void;
  onDelete: (folder: CompanyFolderRead) => void;
  /** Empty-state CTA; omitted when the member can't create folders. */
  onCreateRoot?: () => void;
  treeRef: React.MutableRefObject<TreeInstance<CompanyFolderRead> | null>;
  initialExpandedItems: string[];
  /** Badge custom rows with their company (the page spans several companies). */
  showCompany: boolean;
}

function CompanyFolderTreeInner({
  ownerType,
  onAddSubfolder,
  onRename,
  onDelete,
  onCreateRoot,
  treeRef,
  initialExpandedItems,
  showCompany,
}: CompanyFolderTreeInnerProps) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  // headless-tree's `getItem` is sync — a folder's data always arrives bundled
  // with its parent's children fetch (`getChildrenWithData`) before any row
  // for it renders, so this cache is populated ahead of every `getItem` call
  // for a real folder id. The fallback below only matters for ids headless-tree
  // asks about before that bundle arrives (e.g. the root, seeded up front) —
  // it must never hand back the root's own identity for a *different* id.
  const itemDataCache = useRef(new Map<string, CompanyFolderRead>());
  itemDataCache.current.set(ROOT_ID, rootFolder());

  const tree = useTree<CompanyFolderRead>({
    rootItemId: ROOT_ID,
    initialState: { expandedItems: initialExpandedItems },
    getItemName: (item) => item.getItemData().name,
    isItemFolder: (item) => {
      const data = item.getItemData();
      return data.uuid === ROOT_ID || (data.child_folder_count ?? 0) > 0;
    },
    dataLoader: {
      getItem: (id) =>
        itemDataCache.current.get(id) ?? { ...rootFolder(), uuid: id, name: "", is_root: false },
      getChildrenWithData: async (id) => {
        const parentUuid = id === ROOT_ID ? null : id;
        // TanStack Query still owns the cache/dedupe (ADR 0003) — headless-tree
        // only decides *when* to call this (on expand) and holds its own
        // lightweight expand/loading view-state on top. The root level comes
        // from `?owner_type=` (system + custom in one list); deeper levels go
        // through `parent_uuid`.
        const children = await queryClient.fetchQuery(
          parentUuid === null
            ? {
                queryKey: companyFoldersKeys.category(scopeKey, ownerType),
                queryFn: () => companyFoldersApi.listCategoryFolders(ownerType),
              }
            : {
                queryKey: companyFoldersKeys.children(scopeKey, parentUuid),
                queryFn: () => companyFoldersApi.listChildren(parentUuid),
              },
        );
        children.forEach((child) => itemDataCache.current.set(child.uuid, child));
        return children.map((child) => ({ id: child.uuid, data: child }));
      },
    },
    features: [asyncDataLoaderFeature, selectionFeature, hotkeysCoreFeature],
  });

  treeRef.current = tree;

  const root = tree.getRootItem();
  // `getItems()` only ever returns the root's *descendants* (headless-tree
  // never includes the synthetic root itself), so this is already the full
  // flattened visible list — no filtering needed. Each item's own `level`
  // drives `TreeItem`'s indent, so this one flat map is what actually renders
  // a nested tree, not just root's direct children (see the file-header note
  // on `AttachmentTree`'s cap).
  const visibleItems = tree.getItems();

  if (root.isLoading() && visibleItems.length === 0) {
    return (
      <div className="flex flex-col gap-1 p-2">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }

  if (visibleItems.length === 0) {
    return (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconFolder />
          </EmptyMedia>
          <EmptyTitle>No folders yet</EmptyTitle>
          <EmptyDescription>
            {`Create a folder and it will appear on the Documents tab of every ${ownerTypeLabel(ownerType).toLowerCase().replace(/s$/, "")}, next to Rooler's system categories.`}
          </EmptyDescription>
        </EmptyHeader>
        {onCreateRoot ? (
          <EmptyContent>
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={onCreateRoot}
            >
              <IconPlus className="mr-1.5 size-4" />
              New folder
            </Button>
          </EmptyContent>
        ) : null}
      </Empty>
    );
  }

  return (
    <Tree tree={tree} indent={FOLDER_ROW_INDENT} className="py-1">
      <AssistiveTreeDescription tree={tree} />
      {visibleItems.map((item, index) => (
        <CompanyFolderTreeRow
          key={item.getId()}
          item={item}
          // Hairlines separate top-level folders only; a subtree reads as one
          // block under its parent, held together by the depth rails.
          separated={index > 0 && item.getItemMeta().level === 0}
          onAddSubfolder={onAddSubfolder}
          onRename={onRename}
          onDelete={onDelete}
          showCompany={showCompany}
        />
      ))}
    </Tree>
  );
}

function CompanyFolderTreeRow({
  item,
  separated,
  onAddSubfolder,
  onRename,
  onDelete,
  showCompany,
}: {
  item: ItemInstance<CompanyFolderRead>;
  separated: boolean;
  showCompany: boolean;
  onAddSubfolder: (parent: CompanyFolderRead) => void;
  onRename: (folder: CompanyFolderRead) => void;
  onDelete: (folder: CompanyFolderRead) => void;
}) {
  const data = item.getItemData();
  const isSystem = Boolean(data.is_system);
  const childCount = data.child_folder_count ?? 0;
  const meta = [
    childCount > 0 ? `${childCount} ${childCount === 1 ? "subfolder" : "subfolders"}` : null,
    isSystem || data.is_subfolder_creation_allowed ? null : "subfolders off",
  ]
    .filter(Boolean)
    .join(" · ");

  // Stop propagation so clicking an action doesn't also fire the row's own
  // select/expand toggle (the row itself is the click target `getProps()` wires up).
  const stop = (event: React.MouseEvent) => event.stopPropagation();

  return (
    // headless-tree's `getProps()` makes the row the `treeitem` (role, aria,
    // tabIndex, focus/click handlers). It is a `div`, not `shared/ui/tree`'s
    // `<button>` `TreeItem`, so the action buttons inside are valid HTML.
    <FolderRow
      {...item.getProps()}
      aria-expanded={item.isFolder() ? item.isExpanded() : undefined}
      data-selected={item.isSelected()}
      name={data.name}
      meta={meta || undefined}
      level={item.getItemMeta().level}
      expandable={item.isFolder()}
      expanded={item.isExpanded()}
      loading={item.isLoading()}
      className={separated ? "border-t border-line" : undefined}
      badge={
        isSystem ? (
          <span
            className="inline-flex h-5 shrink-0 items-center gap-1 rounded-md bg-surface-secondary px-1.5 text-[11px] font-medium text-label-tertiary"
            title="Managed by Rooler — can't be renamed or removed"
          >
            <Lock className="size-3" aria-hidden />
            System
          </span>
        ) : showCompany && data.company ? (
          <FolderCompanyBadge name={data.company.name} />
        ) : undefined
      }
      actions={
        isSystem ? undefined : (
          <>
            {data.can_create_subfolders ? (
              <Can permission={PERMISSIONS.FILE_CREATE}>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 text-label-secondary hover:text-label"
                  aria-label={`Add subfolder to ${data.name}`}
                  onClick={(event) => {
                    stop(event);
                    onAddSubfolder(data);
                  }}
                >
                  <IconPlus className="size-4" />
                </Button>
              </Can>
            ) : null}
            <Can permission={PERMISSIONS.FILE_UPDATE}>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-label-secondary hover:text-label"
                aria-label={`Rename ${data.name}`}
                onClick={(event) => {
                  stop(event);
                  onRename(data);
                }}
              >
                <IconEdit02 className="size-4" />
              </Button>
            </Can>
            <Can permission={PERMISSIONS.FILE_DELETE}>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-label-secondary hover:text-status-red"
                aria-label={`Delete ${data.name}`}
                onClick={(event) => {
                  stop(event);
                  onDelete(data);
                }}
              >
                <IconTrash01 className="size-4" />
              </Button>
            </Can>
          </>
        )
      }
    />
  );
}

/**
 * Company Settings' folder-structure manager for one document category
 * (BAC-380): a lazily-loaded tree over `company-folders` — the root level
 * mixes Rooler's locked system folders with the company's own category
 * folders (`?owner_type=`), deeper levels are fetched on expand via
 * `parent_uuid`. Everything created here appears on the Documents tab of
 * every entity of that type. Pure structure management, no file browsing —
 * the API has no "list files in a folder" endpoint, only upload.
 *
 * Mutations invalidate broadly and remount the tree (`refreshKey`) rather
 * than patching individual nodes — simpler, and correct for a settings
 * screen that isn't being live-edited by multiple people at once. The one
 * thing that can't just reset on remount is which rows were expanded: `bump`
 * snapshots the live tree's `expandedItems` first and feeds it back in as
 * `initialState`, so a rename/delete three levels deep doesn't collapse the
 * whole tree back to root.
 */
export function CompanyFolderTree({ ownerType }: { ownerType: CompanyFolderOwnerType }) {
  const [refreshKey, setRefreshKey] = useState(0);
  // The list spans the `?company=` selection: a selection change re-reads it
  // under the new key — the inner tree's lazy loader caches its levels, so it
  // is re-keyed with the scope (the page itself stays mounted).
  const scopeKey = useScopeKey();
  const showCompany = useSingleCompanyId() === null;
  const treeRef = useRef<TreeInstance<CompanyFolderRead> | null>(null);
  const expandedItemsRef = useRef<string[]>([]);

  const bump = (extraExpandedId?: string) => {
    const current = treeRef.current?.getState().expandedItems ?? expandedItemsRef.current;
    expandedItemsRef.current =
      extraExpandedId && !current.includes(extraExpandedId)
        ? [...current, extraExpandedId]
        : current;
    setRefreshKey((key) => key + 1);
  };

  const [formTarget, setFormTarget] = useState<CompanyFolderFormTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CompanyFolderRead | null>(null);
  const deleteMutation = useDeleteCompanyFolderMutation();
  const canCreate = useCan(PERMISSIONS.FILE_CREATE);
  // Same query the tree's root level runs — one request feeds both.
  const { data: rootFolders, isLoading: isRootLoading } = useCompanyRootFoldersQuery(ownerType);
  const rootCount = rootFolders?.length ?? 0;

  // A category folder's files belong to real entities, so the confirm dialog
  // pulls the detail row — the only response with `files_count`/`owners_count`
  // — and names what the delete takes with it ("12 files used by 37 drivers").
  const { data: deleteDetail } = useCompanyFolderDetailQuery(deleteTarget?.uuid ?? null);
  const ownerNoun = ownerTypeLabel(ownerType).toLowerCase();
  const deleteCompany = showCompany ? (deleteTarget?.company?.name ?? null) : null;
  const deleteDescription = (() => {
    const base = deleteCompany
      ? `This permanently deletes ${deleteCompany}'s folder along with every subfolder and file inside it.`
      : "This permanently deletes the folder along with every subfolder and file inside it.";
    const files = deleteDetail?.files_count;
    if (files == null) return base;
    if (files === 0)
      return deleteCompany
        ? `This permanently deletes ${deleteCompany}'s folder and its subfolders. It holds no files.`
        : "This permanently deletes the folder and its subfolders. It holds no files.";
    const owners = deleteDetail?.owners_count ?? 0;
    const filesPart = `${files} ${files === 1 ? "file" : "files"}`;
    const ownersPart =
      owners > 0
        ? ` used by ${owners} ${owners === 1 ? ownerNoun.replace(/s$/, "") : ownerNoun}`
        : "";
    return `${base} ${filesPart}${ownersPart} will be deleted.`;
  })();

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    deleteMutation.mutate(deleteTarget.uuid, {
      onSuccess: (result) => {
        showSuccessToast(
          result.deleted_folders > 1 || result.deleted_files > 0
            ? `Deleted "${deleteTarget.name}" — ${result.deleted_folders} folder(s) and ${result.deleted_files} file(s)`
            : `Deleted "${deleteTarget.name}"`,
        );
        setDeleteTarget(null);
        bump();
      },
      onError: (error) => showErrorToast(getErrorMessage(error)),
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Same shape as the other Administration boards: the count on the left,
          the create action pinned right. Subfolders are added from their row. */}
      <header className="flex h-9 shrink-0 items-center justify-between gap-4">
        <div className="text-sm tabular-nums text-label-secondary">
          {isRootLoading ? (
            <Skeleton className="h-4 w-32" />
          ) : (
            <>
              <span className="text-label">{rootCount}</span>{" "}
              {rootCount === 1 ? "category" : "categories"}
            </>
          )}
        </div>
        {canCreate ? (
          <Button
            className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
            onClick={() =>
              setFormTarget({ mode: "create", parentUuid: null, parent: null, ownerType })
            }
          >
            <IconPlus className="mr-1.5 size-4" />
            New folder
          </Button>
        ) : null}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-line bg-surface">
        <CompanyFolderTreeInner
          key={`${scopeKey}:${refreshKey}`}
          ownerType={ownerType}
          showCompany={showCompany}
          treeRef={treeRef}
          initialExpandedItems={expandedItemsRef.current}
          onCreateRoot={
            canCreate
              ? () => setFormTarget({ mode: "create", parentUuid: null, parent: null, ownerType })
              : undefined
          }
          onAddSubfolder={(parent) =>
            setFormTarget({ mode: "create", parentUuid: parent.uuid, parent, ownerType })
          }
          onRename={(folder) => setFormTarget({ mode: "rename", folder, ownerType })}
          onDelete={setDeleteTarget}
        />
      </div>

      <CompanyFolderFormDialog
        open={Boolean(formTarget)}
        onOpenChange={(open) => {
          if (!open) setFormTarget(null);
        }}
        target={formTarget}
        onSaved={() => {
          // A subfolder created under a collapsed parent would otherwise
          // reappear collapsed too — expand the parent so the new row is
          // actually visible instead of silently landing off-screen.
          const parentUuid =
            formTarget?.mode === "create" ? (formTarget.parentUuid ?? undefined) : undefined;
          setFormTarget(null);
          bump(parentUuid);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete "${deleteTarget?.name}"?`}
        description={deleteDescription}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
