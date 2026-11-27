"use client";

import { useMemo, useState } from "react";
import { Check, Plus } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useDebouncedValue } from "@/shared/hooks";
import { Button } from "@/shared/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/components/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { TagBadge } from "./tag-badge";
import { useOwnerTagsQuery } from "../hooks/use-owner-tags-query";
import { useTagsListQuery } from "../hooks/use-tags-list-query";
import { useAttachTag, useDetachTag } from "../hooks/use-tag-assignment-mutations";
import { DEFAULT_TAG_COLOR, TAG_COLOR_SWATCHES, getTagColor } from "../model/tag-colors";

interface TagControlProps {
  ownerType: string;
  ownerUuid: string;
  /**
   * Owner-level lock (read-only view): renders the attached tags as plain
   * chips with no attach/detach controls. Tag permissions are checked inside.
   */
  disabled?: boolean;
  /**
   * After a successful attach or detach — for a consumer whose other reads the
   * backend changes along with the tag (a dispatcher's activity log gains a
   * `tag_added` / `tag_removed` entry). The tag caches refresh on their own.
   */
  onChanged?: () => void;
}

/**
 * Self-contained tag input/chip control over the generic `/tags` API:
 * type-ahead search, create-on-the-fly, color swatches, attach/detach.
 * Drop it in with `ownerType` + `ownerUuid`; it owns its server state.
 */
export function TagControl({ ownerType, ownerUuid, disabled = false, onChanged }: TagControlProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [newColor, setNewColor] = useState<string>(DEFAULT_TAG_COLOR);
  const debouncedSearch = useDebouncedValue(search, 300);

  const ownerTagsQuery = useOwnerTagsQuery(ownerType, ownerUuid);
  const searchQuery = useTagsListQuery({ search: debouncedSearch, limit: 20 });
  const attach = useAttachTag();
  const detach = useDetachTag();
  // Attach/create hit /tags with `tags:create`, detach with `tags:delete` —
  // the control gates itself so no consumer has to know the tag domain.
  const canAttach = useCan(PERMISSIONS.TAGS_CREATE);
  const canDetach = useCan(PERMISSIONS.TAGS_DELETE);
  const showAttach = !disabled && canAttach;
  const showDetach = !disabled && canDetach;

  const attachedTags = useMemo(() => ownerTagsQuery.data?.tags ?? [], [ownerTagsQuery.data]);
  const attachedNames = useMemo(
    () => new Set(attachedTags.map((t) => t.name.toLowerCase())),
    [attachedTags],
  );

  const results = (searchQuery.data?.tags ?? []).filter(
    (t) => !attachedNames.has(t.name.toLowerCase()),
  );

  const trimmed = search.trim();
  const exactExists =
    attachedNames.has(trimmed.toLowerCase()) ||
    (searchQuery.data?.tags ?? []).some((t) => t.name.toLowerCase() === trimmed.toLowerCase());
  const canCreate = trimmed.length > 0 && !exactExists;

  const handleAttach = (name: string, color?: string | null) => {
    if (!name.trim()) return;
    attach.mutate(
      {
        name: name.trim(),
        owner_type: ownerType,
        owner_uuid: ownerUuid,
        color: color ?? null,
      },
      { onSuccess: () => onChanged?.() },
    );
    setSearch("");
  };

  const handleDetach = (tagUuid: string) => {
    detach.mutate({ tagUuid, ownerType, ownerUuid }, { onSuccess: () => onChanged?.() });
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {attachedTags.map((tag) => (
        <TagBadge
          key={tag.uuid}
          name={tag.name}
          color={tag.color}
          description={tag.description}
          disabled={tag.uuid.startsWith("optimistic-")}
          onRemove={showDetach ? () => handleDetach(tag.uuid) : undefined}
        />
      ))}

      {showAttach ? (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 gap-1 border-dashed px-2 text-xs font-normal text-muted-foreground"
            >
              <Plus className="size-3" />
              Tag
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-0" align="start">
            <Command shouldFilter={false}>
              <CommandInput
                placeholder="Search or create…"
                value={search}
                onValueChange={setSearch}
              />
              <CommandList>
                {!canCreate && results.length === 0 && (
                  <CommandEmpty>
                    {searchQuery.isFetching ? "Searching…" : "No tags found."}
                  </CommandEmpty>
                )}
                {results.length > 0 && (
                  <CommandGroup>
                    {results.map((tag) => (
                      <CommandItem
                        key={tag.uuid}
                        value={tag.name}
                        onSelect={() => handleAttach(tag.name, tag.color)}
                      >
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: getTagColor(tag.color) }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{tag.name}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                {canCreate && (
                  <CommandGroup heading="Create">
                    <CommandItem
                      value={`__create__${trimmed}`}
                      onSelect={() => handleAttach(trimmed, newColor)}
                    >
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: newColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        Create <span className="font-medium">{trimmed}</span>
                      </span>
                    </CommandItem>
                    <div className="flex flex-wrap gap-1.5 px-2 py-2">
                      {TAG_COLOR_SWATCHES.map((swatch) => (
                        <button
                          key={swatch.value}
                          type="button"
                          aria-label={swatch.name}
                          onClick={() => setNewColor(swatch.value)}
                          className={cn(
                            "flex size-5 items-center justify-center rounded-full ring-offset-1 transition",
                            newColor === swatch.value && "ring-2 ring-ring",
                          )}
                          style={{ backgroundColor: swatch.value }}
                        >
                          {newColor === swatch.value && <Check className="size-3 text-white" />}
                        </button>
                      ))}
                    </div>
                  </CommandGroup>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  );
}
