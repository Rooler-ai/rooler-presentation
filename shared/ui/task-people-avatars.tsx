import { cn } from "@/shared/lib/cn";
import { getInitials } from "@/shared/lib/format";
import { IconUser02 } from "@/shared/ui/icons";

/**
 * A person on a task — its assignee or who created it: their initials on blue,
 * or the user glyph when nobody is. `sm` on a card and in the task dialog
 * (Figma 4890:66652), `md` in the create form.
 */
export function TaskPersonAvatar({
  name,
  size = "sm",
}: {
  name?: string | null;
  size?: "sm" | "md";
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center",
        size === "sm" ? "size-6 rounded-lg" : "size-8 rounded-[10px]",
        name
          ? "bg-primary text-xs font-bold text-white uppercase"
          : "border border-line bg-surface-card text-primary",
      )}
    >
      {name ? getInitials(name) : <IconUser02 className="size-4" aria-hidden />}
    </span>
  );
}

/**
 * A task's assignees as overlapping avatars — the first few, then "+N" — or
 * the user glyph when nobody is assigned.
 */
export function TaskPeopleAvatars({
  names,
  size = "sm",
  max = 3,
}: {
  names: string[];
  size?: "sm" | "md";
  max?: number;
}) {
  if (names.length === 0) return <TaskPersonAvatar size={size} />;
  const shown = names.length > max ? names.slice(0, max - 1) : names;
  const more = names.length - shown.length;
  return (
    <span className="flex shrink-0 items-center">
      {shown.map((name, index) => (
        <span
          key={`${name}-${index}`}
          className={cn("rounded-lg ring-2 ring-surface", index > 0 && "-ml-1.5")}
        >
          <TaskPersonAvatar name={name} size={size} />
        </span>
      ))}
      {more > 0 ? (
        <span
          className={cn(
            "-ml-1.5 flex shrink-0 items-center justify-center bg-surface-tertiary font-bold text-label-secondary ring-2 ring-surface",
            size === "sm" ? "size-6 rounded-lg text-[11px]" : "size-8 rounded-[10px] text-xs",
          )}
        >
          +{more}
        </span>
      ) : null}
    </span>
  );
}

/** Display names of a task's assignees, in the API's order. */
export const assigneeNames = (people: { full_name?: string | null }[] | null | undefined) =>
  (people ?? []).map((person) => person.full_name?.trim() || "Unknown");
