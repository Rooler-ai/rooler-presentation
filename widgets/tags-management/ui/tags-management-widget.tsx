"use client";

import { useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { ConfirmDialog } from "@/shared/ui";
import { useDebouncedValue } from "@/shared/hooks";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import {
  getErrorStatus,
  TagBadge,
  useDeleteTag,
  useTagDetailQuery,
  useTagsListQuery,
  type TagRead,
} from "@/entities/tag";
import { TagFormDialog } from "./tag-form-dialog";
import { TagItemsDialog } from "./tag-items-dialog";

export function TagsManagementWidget() {
  const [search, setSearch] = useState("");
  const canCreate = useCan(PERMISSIONS.TAGS_CREATE);
  const debouncedSearch = useDebouncedValue(search, 300);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<TagRead | null>(null);
  const [deletingTag, setDeletingTag] = useState<TagRead | null>(null);
  const [viewingTag, setViewingTag] = useState<TagRead | null>(null);

  const { data, isLoading, isError, error } = useTagsListQuery({
    search: debouncedSearch,
    limit: 100,
  });
  const deleteTag = useDeleteTag();
  const deletingDetail = useTagDetailQuery(deletingTag?.uuid, Boolean(deletingTag));

  const tags = data?.tags ?? [];
  const isForbidden = isError && getErrorStatus(error) === 403;
  const assignmentCount = deletingDetail.data?.assignment_count ?? 0;

  const openCreate = () => {
    setEditingTag(null);
    setFormOpen(true);
  };

  const openEdit = (tag: TagRead) => {
    setEditingTag(tag);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    if (!deletingTag) return;
    try {
      await deleteTag.mutateAsync(deletingTag.uuid);
    } finally {
      setDeletingTag(null);
    }
  };

  return (
    <div className="flex w-full max-w-3xl flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="relative w-64 max-w-full">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tags…"
            className="h-9 pl-8"
          />
        </div>
        {canCreate ? (
          <Button onClick={openCreate} className="h-9">
            <Plus className="mr-1.5 size-4" />
            New tag
          </Button>
        ) : null}
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="w-24 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isForbidden ? (
              <TableRow>
                <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                  You don&apos;t have permission to view tags.
                </TableCell>
              </TableRow>
            ) : isLoading ? (
              <TableRow>
                <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                  Loading…
                </TableCell>
              </TableRow>
            ) : tags.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                  {debouncedSearch ? "No tags match your search." : "No tags yet."}
                </TableCell>
              </TableRow>
            ) : (
              tags.map((tag) => (
                <TableRow key={tag.uuid}>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => setViewingTag(tag)}
                      aria-label={`Show entities tagged ${tag.name}`}
                      className="cursor-pointer rounded-md transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <TagBadge name={tag.name} color={tag.color} />
                    </button>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{tag.description || "—"}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Can permission={PERMISSIONS.TAGS_UPDATE}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          aria-label={`Edit ${tag.name}`}
                          onClick={() => openEdit(tag)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                      </Can>
                      <Can permission={PERMISSIONS.TAGS_DELETE}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground hover:text-destructive"
                          aria-label={`Delete ${tag.name}`}
                          onClick={() => setDeletingTag(tag)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </Can>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <TagFormDialog open={formOpen} onOpenChange={setFormOpen} tag={editingTag} />

      <TagItemsDialog tag={viewingTag} onOpenChange={(open) => !open && setViewingTag(null)} />

      <ConfirmDialog
        open={Boolean(deletingTag)}
        onOpenChange={(open) => !open && setDeletingTag(null)}
        title={<>Delete “{deletingTag?.name}”?</>}
        description={
          assignmentCount > 0
            ? `This tag is used on ${assignmentCount} ${
                assignmentCount === 1 ? "entity" : "entities"
              }. Deleting it will remove those assignments.`
            : "This tag isn't used anywhere. This can't be undone."
        }
        isPending={deleteTag.isPending}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
