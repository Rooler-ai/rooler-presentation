import type { ElementType, ReactNode } from "react";

/**
 * White edit-mode card with the round-icon header (Figma 1660:118675) — the
 * form-mode counterpart of `InfoGridCard`'s header, body is a field stack.
 */
export function EditCardShell({
  icon: Icon,
  title,
  children,
}: {
  icon: ElementType;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 bg-surface px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-surface-tertiary">
          <Icon className="size-5 text-label" />
        </span>
        <h3 className="text-lg/6 font-semibold text-label">{title}</h3>
      </div>
      <div className="flex flex-col gap-1.5">{children}</div>
    </section>
  );
}
