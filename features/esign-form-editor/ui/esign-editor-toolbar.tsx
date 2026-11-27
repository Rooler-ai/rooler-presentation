"use client";

import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  BoldIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  type LucideIcon,
  PilcrowIcon,
  Redo2Icon,
  TableIcon,
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Separator } from "@/shared/ui/components/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconChevronDown } from "@/shared/ui/icons";

interface ToolButtonProps {
  label: string;
  icon: LucideIcon;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function ToolButton({ label, icon: Icon, active, disabled, onClick }: ToolButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          aria-pressed={active}
          disabled={disabled}
          onClick={onClick}
          className={cn("size-8 text-label-secondary", active && "bg-surface-secondary text-label")}
        >
          <Icon className="size-4" aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

const ToolSeparator = () => <Separator orientation="vertical" className="mx-1 h-5" />;

/**
 * Only what the backend keeps (docs/guides/esign/handoff.md "Writing a
 * document"): headings, paragraphs, bold / italic / underline, lists, tables
 * and line breaks (Shift+Enter). The Insert menu sits at the end.
 */
export function EsignEditorToolbar({ editor, insert }: { editor: Editor; insert?: ReactNode }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      paragraph: e.isActive("paragraph"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      bulletList: e.isActive("bulletList"),
      orderedList: e.isActive("orderedList"),
      inTable: e.isActive("table"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex shrink-0 flex-wrap items-center gap-0.5 border-b border-line bg-surface px-3 py-1.5"
    >
      <ToolButton
        label="Undo"
        icon={Undo2Icon}
        disabled={!state.canUndo}
        onClick={() => chain().undo().run()}
      />
      <ToolButton
        label="Redo"
        icon={Redo2Icon}
        disabled={!state.canRedo}
        onClick={() => chain().redo().run()}
      />
      <ToolSeparator />
      <ToolButton
        label="Text"
        icon={PilcrowIcon}
        active={state.paragraph}
        onClick={() => chain().setParagraph().run()}
      />
      <ToolButton
        label="Heading 1"
        icon={Heading1Icon}
        active={state.h1}
        onClick={() => chain().toggleHeading({ level: 1 }).run()}
      />
      <ToolButton
        label="Heading 2"
        icon={Heading2Icon}
        active={state.h2}
        onClick={() => chain().toggleHeading({ level: 2 }).run()}
      />
      <ToolButton
        label="Heading 3"
        icon={Heading3Icon}
        active={state.h3}
        onClick={() => chain().toggleHeading({ level: 3 }).run()}
      />
      <ToolSeparator />
      <ToolButton
        label="Bold"
        icon={BoldIcon}
        active={state.bold}
        onClick={() => chain().toggleBold().run()}
      />
      <ToolButton
        label="Italic"
        icon={ItalicIcon}
        active={state.italic}
        onClick={() => chain().toggleItalic().run()}
      />
      <ToolButton
        label="Underline"
        icon={UnderlineIcon}
        active={state.underline}
        onClick={() => chain().toggleUnderline().run()}
      />
      <ToolSeparator />
      <ToolButton
        label="Bulleted list"
        icon={ListIcon}
        active={state.bulletList}
        onClick={() => chain().toggleBulletList().run()}
      />
      <ToolButton
        label="Numbered list"
        icon={ListOrderedIcon}
        active={state.orderedList}
        onClick={() => chain().toggleOrderedList().run()}
      />
      <ToolSeparator />
      {state.inTable ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1 text-label-secondary"
            >
              <TableIcon className="size-4" aria-hidden />
              Table
              <IconChevronDown className="size-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={() => chain().addRowBefore().run()}>
              Row above
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => chain().addRowAfter().run()}>
              Row below
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => chain().addColumnBefore().run()}>
              Column left
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => chain().addColumnAfter().run()}>
              Column right
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => chain().toggleHeaderRow().run()}>
              Header row
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => chain().deleteRow().run()}>
              Delete row
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => chain().deleteColumn().run()}>
              Delete column
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => chain().deleteTable().run()}>
              Delete table
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <ToolButton
          label="Insert table"
          icon={TableIcon}
          onClick={() => chain().insertTable({ rows: 3, cols: 2, withHeaderRow: false }).run()}
        />
      )}
      {insert ? <div className="ml-auto">{insert}</div> : null}
    </div>
  );
}
