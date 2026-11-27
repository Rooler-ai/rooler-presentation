"use client";

import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  CodeIcon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  MinusIcon,
  Redo2Icon,
  StrikethroughIcon,
  TextQuoteIcon,
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconChevronDown, IconTable } from "@/shared/ui/icons";

import { SOP_TEXT_ALIGNMENTS, type RuleBlockAttrs, type SopTextAlignment } from "./extensions";
import { ImageControl } from "./image-control";
import { LinkControl } from "./link-control";
import { LiveValueControl } from "./live-value-control";
import { RuleBlockControl } from "./rule-block-control";
import { ToolButton, ToolSeparator } from "./toolbar-parts";

const ALIGN_BUTTONS: Record<SopTextAlignment, { label: string; icon: typeof AlignLeftIcon }> = {
  left: { label: "Align left", icon: AlignLeftIcon },
  center: { label: "Align center", icon: AlignCenterIcon },
  right: { label: "Align right", icon: AlignRightIcon },
  justify: { label: "Justify", icon: AlignJustifyIcon },
};

const TEXT_STYLES = [
  { label: "Text", level: null },
  { label: "Heading 1", level: 1 },
  { label: "Heading 2", level: 2 },
  { label: "Heading 3", level: 3 },
  { label: "Heading 4", level: 4 },
] as const;

/**
 * Only what the backend keeps (handoff 20, "Editor content"): text styles up
 * to heading 4; bold / italic / underline / strike / code; links; lists,
 * quotes, a divider; tables; pictures (by link or uploaded); rule blocks; and live values
 * (handoff 25 — off with `liveValueDisabledReason` for a Part 382 SOP). No
 * code blocks, no task lists.
 */
export function SopEditorToolbar({
  editor,
  liveValueDisabledReason = null,
  liveValueKeys = null,
  sopUuid,
}: {
  editor: Editor;
  /** The SOP being edited: where "Upload" puts a picture; without it, pictures by link only. */
  sopUuid?: string;
  liveValueDisabledReason?: string | null;
  /** A translation's allowed live values (`LiveValueControl`); `null` = any. */
  liveValueKeys?: ReadonlySet<string> | null;
}) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const level = TEXT_STYLES.find(
        (style) => style.level !== null && e.isActive("heading", { level: style.level }),
      )?.level;
      const rule = e.isActive("ruleBlock")
        ? (e.getAttributes("ruleBlock") as Partial<RuleBlockAttrs>)
        : null;
      return {
        level: level ?? null,
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        underline: e.isActive("underline"),
        strike: e.isActive("strike"),
        code: e.isActive("code"),
        link: e.isActive("link"),
        bulletList: e.isActive("bulletList"),
        orderedList: e.isActive("orderedList"),
        blockquote: e.isActive("blockquote"),
        inTable: e.isActive("table"),
        align:
          SOP_TEXT_ALIGNMENTS.find((alignment) => e.isActive({ textAlign: alignment })) ?? null,
        ruleKind: rule?.kind ?? null,
        ruleCitation: rule?.citation ?? null,
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
      };
    },
  });
  const chain = () => editor.chain().focus();
  const textStyle = TEXT_STYLES.find((style) => style.level === state.level) ?? TEXT_STYLES[0];
  const rule: RuleBlockAttrs | null = state.ruleKind
    ? { kind: state.ruleKind, citation: state.ruleCitation }
    : null;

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
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-28 justify-between gap-1 text-label-secondary"
          >
            {textStyle.label}
            <IconChevronDown className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {TEXT_STYLES.map((style) => (
            <DropdownMenuItem
              key={style.label}
              onSelect={() =>
                style.level === null
                  ? chain().setParagraph().run()
                  : chain().setHeading({ level: style.level }).run()
              }
            >
              {style.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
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
      <ToolButton
        label="Strikethrough"
        icon={StrikethroughIcon}
        active={state.strike}
        onClick={() => chain().toggleStrike().run()}
      />
      <ToolButton
        label="Code"
        icon={CodeIcon}
        active={state.code}
        onClick={() => chain().toggleCode().run()}
      />
      <LinkControl editor={editor} active={state.link} />
      <ToolSeparator />
      {SOP_TEXT_ALIGNMENTS.map((alignment) => (
        <ToolButton
          key={alignment}
          label={ALIGN_BUTTONS[alignment].label}
          icon={ALIGN_BUTTONS[alignment].icon}
          active={state.align === alignment}
          onClick={() =>
            // Pressing the active one again clears it back to unaligned.
            state.align === alignment
              ? chain().unsetTextAlign().run()
              : chain().setTextAlign(alignment).run()
          }
        />
      ))}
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
      <ToolButton
        label="Quote"
        icon={TextQuoteIcon}
        active={state.blockquote}
        onClick={() => chain().toggleBlockquote().run()}
      />
      <ToolButton
        label="Divider"
        icon={MinusIcon}
        onClick={() => chain().setHorizontalRule().run()}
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
              <IconTable className="size-4" aria-hidden />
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
          icon={IconTable}
          onClick={() => chain().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()}
        />
      )}
      <ImageControl editor={editor} sopUuid={sopUuid} />
      <ToolSeparator />
      <RuleBlockControl editor={editor} current={rule} />
      <LiveValueControl
        editor={editor}
        disabledReason={liveValueDisabledReason}
        allowedKeys={liveValueKeys}
      />
    </div>
  );
}
