"use client";

import * as React from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  /** Unique key representing the active document (e.g. sceneId). Re-syncs content only when this changes or forceSyncVersion bumps. */
  documentKey: string;
  forceSyncVersion?: number;
  initialHtml: string;
  initialJson?: Record<string, unknown> | null;
  readOnly?: boolean;
  placeholder?: string;
  onChange: (payload: { html: string; json: Record<string, unknown>; wordCount: number }) => void;
  onSaveShortcut?: () => void;
  className?: string;
}

function countWordsFromText(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

interface ToolbarButtonProps {
  active?: boolean;
  disabled?: boolean;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}

function ToolbarButton({ active, disabled, title, onClick, children }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-[3px] border text-fg-secondary transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed",
        active
          ? "border-accent/50 bg-accent-soft text-accent"
          : "border-transparent hover:border-line hover:bg-subtle hover:text-fg"
      )}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  documentKey,
  forceSyncVersion = 0,
  initialHtml,
  initialJson,
  readOnly = false,
  placeholder = "Write the scene beats, sensory cues, and camera direction here…",
  onChange,
  onSaveShortcut,
  className,
}: RichTextEditorProps) {
  const [wordCount, setWordCount] = React.useState(() =>
    countWordsFromText(initialHtml.replace(/<[^>]+>/g, " "))
  );
  const lastSyncRef = React.useRef<string>(`${documentKey}:${forceSyncVersion}`);
  const saveRef = React.useRef(onSaveShortcut);
  saveRef.current = onSaveShortcut;

  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    immediatelyRender: false,
    editable: !readOnly,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Placeholder.configure({
        placeholder,
        emptyEditorClass:
          "before:content-[attr(data-placeholder)] before:text-fg-muted before:float-left before:h-0 before:pointer-events-none",
      }),
    ],
    content: initialJson ?? initialHtml ?? "",
    editorProps: {
      attributes: {
        class:
          "verse-prose min-h-[340px] px-6 py-5 text-[15px] leading-[1.8] text-fg focus:outline-none [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:tracking-[-0.02em] [&_h3]:font-display [&_h3]:text-base [&_h3]:font-semibold [&_h3]:mt-4 [&_h3]:mb-1.5 [&_p]:mb-3 [&_blockquote]:border-l-2 [&_blockquote]:border-accent/60 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-fg-secondary [&_blockquote]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-3 [&_hr]:my-6 [&_hr]:border-line-default",
      },
      handleKeyDown: (_view, event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
          event.preventDefault();
          saveRef.current?.();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      const json = ed.getJSON() as Record<string, unknown>;
      const wc = countWordsFromText(ed.getText());
      setWordCount(wc);
      onChangeRef.current({ html, json, wordCount: wc });
    },
  });

  // Update editable state cleanly
  React.useEffect(() => {
    if (!editor) return;
    editor.setEditable(!readOnly);
  }, [editor, readOnly]);

  // Re-sync editor document ONLY when switching scenes or restoring a snapshot
  React.useEffect(() => {
    if (!editor) return;
    const syncToken = `${documentKey}:${forceSyncVersion}`;
    if (lastSyncRef.current === syncToken) return;
    lastSyncRef.current = syncToken;
    editor.commands.setContent(initialJson ?? initialHtml ?? "", { emitUpdate: false });
    setWordCount(countWordsFromText(editor.getText()));
  }, [editor, documentKey, forceSyncVersion, initialHtml, initialJson]);

  return (
    <div
      className={cn(
        "flex flex-col rounded-[4px] border border-line bg-surface overflow-hidden",
        className
      )}
    >
      {/* Editorial Writing Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-elevated/70 px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-0.5">
          <ToolbarButton
            title="Bold (⌘B)"
            active={editor?.isActive("bold")}
            disabled={readOnly || !editor}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <Bold className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Italic (⌘I)"
            active={editor?.isActive("italic")}
            disabled={readOnly || !editor}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <Italic className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Strikethrough"
            active={editor?.isActive("strike")}
            disabled={readOnly || !editor}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </ToolbarButton>

          <span className="mx-1.5 h-4 w-px bg-line-default" aria-hidden />

          <ToolbarButton
            title="Section heading"
            active={editor?.isActive("heading", { level: 2 })}
            disabled={readOnly || !editor}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            <Heading2 className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Beat heading"
            active={editor?.isActive("heading", { level: 3 })}
            disabled={readOnly || !editor}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
          >
            <Heading3 className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Narration quote"
            active={editor?.isActive("blockquote")}
            disabled={readOnly || !editor}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          >
            <Quote className="h-3.5 w-3.5" />
          </ToolbarButton>

          <span className="mx-1.5 h-4 w-px bg-line-default" aria-hidden />

          <ToolbarButton
            title="Bullet list"
            active={editor?.isActive("bulletList")}
            disabled={readOnly || !editor}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <List className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Numbered list"
            active={editor?.isActive("orderedList")}
            disabled={readOnly || !editor}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Scene break"
            disabled={readOnly || !editor}
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
          >
            <Minus className="h-3.5 w-3.5" />
          </ToolbarButton>

          <span className="mx-1.5 h-4 w-px bg-line-default" aria-hidden />

          <ToolbarButton
            title="Undo"
            disabled={readOnly || !editor?.can().undo()}
            onClick={() => editor?.chain().focus().undo().run()}
          >
            <Undo2 className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Redo"
            disabled={readOnly || !editor?.can().redo()}
            onClick={() => editor?.chain().focus().redo().run()}
          >
            <Redo2 className="h-3.5 w-3.5" />
          </ToolbarButton>
        </div>

        <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.06em] text-fg-muted">
          <span>{wordCount.toLocaleString()} words</span>
          <span className="hidden sm:inline">⌘S to save</span>
        </div>
      </div>

      {/* Manuscript Paper Canvas */}
      <div className="flex-1 overflow-y-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
