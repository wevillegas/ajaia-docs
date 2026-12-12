import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { EditorContent, useEditor, useEditorState, type Editor as TiptapEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit"; // v3 StarterKit already includes Underline
import { ArrowLeft, Bold, Check, Eye, FileQuestion, Heading1, Heading2, Italic, List, ListOrdered, Loader2, Pilcrow, RotateCcw, Underline, UserPlus, type LucideIcon } from "lucide-react";
import { api, ApiError, type Doc } from "../api";
import { btn } from "../ui";
import ShareModal from "./ShareModal";

export default function EditorPage() {
  const { id } = useParams();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    setDoc(null);
    setError(null);
    api<{ document: Doc }>(`/documents/${id}`).then(
      (r) => setDoc(r.document),
      (e) => setError(e),
    );
  }, [id]);

  if (error) {
    const notFound = error.status === 404;
    return (
      <main className="mx-auto flex max-w-md flex-col items-center px-6 pt-28 pb-16 text-center">
        <span className="mb-6 grid h-12 w-12 place-items-center rounded-full border border-line bg-surface text-faint">
          <FileQuestion aria-hidden size={22} strokeWidth={1.5} />
        </span>
        <h1 className="font-serif text-[28px] leading-tight tracking-[-0.01em] text-ink">{notFound ? "Document not found" : "Something went wrong"}</h1>
        <p className="mt-2 mb-8 text-[15px] text-balance text-muted">{notFound ? "It may have been deleted, or you don't have access to it." : error.message}</p>
        <Link to="/" className={btn.secondary}>
          <ArrowLeft aria-hidden size={15} strokeWidth={1.75} />
          Back to documents
        </Link>
      </main>
    );
  }
  if (!doc)
    return (
      <div role="status" className="sm:px-6 sm:py-12">
        <span className="sr-only">Loading document…</span>
        <div className="mx-auto max-w-[816px] border-line bg-surface max-sm:border-b sm:min-h-[1056px] sm:rounded-sm sm:border sm:shadow-sheet px-5 py-8 sm:px-12 sm:py-10 md:p-[72px] max-sm:min-h-[60vh]">
          <div className="h-8 w-1/2 animate-pulse rounded-sm bg-subtle" />
          {[92, 100, 84, 96, 60].map((w, i) => (
            <div key={i} className="mt-5 h-3.5 animate-pulse rounded-sm bg-subtle" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
    );
  return <DocEditor key={doc.id} doc={doc} />;
}

type Status = "saved" | "pending" | "saving" | "error";
type Changes = { title?: string; content?: object };

function DocEditor({ doc }: { doc: Doc }) {
  const canEdit = doc.role !== "viewer";
  const [title, setTitle] = useState(doc.title);
  const [status, setStatus] = useState<Status>("saved");
  const [sharing, setSharing] = useState(false);
  const savedTitle = useRef(doc.title);
  const pending = useRef<Changes>({});
  const inFlight = useRef(false);
  const timer = useRef<number>(undefined);

  const hasPending = () => Object.keys(pending.current).length > 0;

  async function flush() {
    clearTimeout(timer.current);
    if (inFlight.current || !hasPending()) return;
    const body = pending.current;
    pending.current = {};
    inFlight.current = true;
    setStatus("saving");
    try {
      await api(`/documents/${doc.id}`, { method: "PATCH", body });
      if (body.title) savedTitle.current = body.title;
      inFlight.current = false;
      if (hasPending()) flush(); // edits made while this save was in flight
      else setStatus("saved");
    } catch {
      pending.current = { ...body, ...pending.current };
      inFlight.current = false;
      setStatus("error");
    }
  }

  function queue(change: Changes) {
    Object.assign(pending.current, change);
    setStatus("pending");
    clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 1000);
  }

  // Warn before closing the tab with unsaved work; flush when navigating away in-app.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (hasPending() || inFlight.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      flush();
    };
  }, []);

  useEffect(() => {
    document.title = `${title || "Untitled document"} - Ajaia Docs`;
  }, [title]);

  const editor = useEditor({
    extensions: [StarterKit],
    content: doc.content,
    editable: canEdit,
    editorProps: { attributes: { class: "doc-content focus:outline-none", "aria-label": "Document content" } },
    onUpdate: ({ editor }) => queue({ content: editor.getJSON() }),
  });

  function changeTitle(value: string) {
    setTitle(value);
    const t = value.trim();
    if (t && t !== savedTitle.current) queue({ title: t });
  }

  function commitTitle() {
    if (!title.trim()) {
      // Empty title isn't allowed: revert to the last saved one.
      delete pending.current.title;
      setTitle(savedTitle.current);
      if (!hasPending() && !inFlight.current) setStatus("saved");
      return;
    }
    flush();
  }

  return (
    <div>
      <div className="sticky top-14 z-20 border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-[864px] items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <Link to="/" className={btn.icon} aria-label="Back to documents">
            <ArrowLeft aria-hidden size={17} strokeWidth={1.75} />
          </Link>
          <input
            value={title}
            readOnly={!canEdit}
            maxLength={200}
            aria-label="Document title"
            onChange={(e) => changeTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className="h-9 min-w-0 flex-1 truncate rounded-sm border border-transparent max-sm:h-10 bg-transparent px-2 font-serif text-[20px] tracking-[-0.005em] text-ink transition-colors duration-150 hover:border-line focus-visible:border-accent read-only:cursor-default read-only:hover:border-transparent"
          />
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {canEdit && <SaveStatus status={status} onRetry={flush} />}
            {doc.role === "owner" && (
              <button onClick={() => setSharing(true)} className={`${btn.primary} max-sm:w-10 max-sm:px-0`}>
                <UserPlus aria-hidden size={15} strokeWidth={1.75} />
                <span className="max-sm:sr-only">Share</span>
              </button>
            )}
          </div>
        </div>
        {canEdit ? (
          editor && <Toolbar editor={editor} />
        ) : (
          <p className="flex items-start justify-center gap-2 border-t border-line bg-canvas px-4 py-2 text-[13px] text-pretty text-muted sm:items-center">
            <Eye aria-hidden size={15} strokeWidth={1.75} className="mt-0.5 shrink-0 text-faint sm:mt-0" />
            <span>
              <span className="font-medium text-ink">View only</span> · {doc.owner.name} shared this document with you as a viewer.
            </span>
          </p>
        )}
      </div>
      {/* Mobile: the paper becomes the full-width page; sm+: a sheet on the canvas. */}
      <main className="sm:px-6 sm:py-12">
        <article className="mx-auto max-w-[816px] border-line bg-surface max-sm:border-b sm:min-h-[1056px] sm:rounded-sm sm:border sm:shadow-sheet px-5 py-8 sm:px-12 sm:py-10 md:p-[72px]">
          <EditorContent editor={editor} />
        </article>
      </main>
      {sharing && <ShareModal docId={doc.id} onClose={() => setSharing(false)} />}
    </div>
  );
}

function SaveStatus({ status, onRetry }: { status: Status; onRetry: () => void }) {
  if (status === "error")
    return (
      <span role="status">
        <button onClick={onRetry} className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-sm px-2 text-[13px] max-sm:h-10 font-medium text-danger transition-colors duration-150 hover:bg-danger-soft">
          <RotateCcw aria-hidden size={14} strokeWidth={2} />
          Error – retry
        </button>
      </span>
    );
  const saved = status === "saved";
  return (
    <span role="status" className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] text-faint">
      {saved ? <Check aria-hidden size={14} strokeWidth={2} /> : <Loader2 aria-hidden size={14} strokeWidth={2} className="animate-spin" />}
      <span className="max-sm:sr-only">{saved ? "Saved" : "Saving…"}</span>
    </span>
  );
}

function Toolbar({ editor }: { editor: TiptapEditor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      paragraph: e.isActive("paragraph"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
    }),
  });
  const c = () => editor.chain().focus();
  type Tool = { icon: LucideIcon; label: string; keys: string; active: boolean; run: () => void };
  const groups: Tool[][] = [
    [
      { icon: Bold, label: "Bold", keys: "Ctrl+B", active: s.bold, run: () => c().toggleBold().run() },
      { icon: Italic, label: "Italic", keys: "Ctrl+I", active: s.italic, run: () => c().toggleItalic().run() },
      { icon: Underline, label: "Underline", keys: "Ctrl+U", active: s.underline, run: () => c().toggleUnderline().run() },
    ],
    [
      { icon: Heading1, label: "Heading 1", keys: "Ctrl+Alt+1", active: s.h1, run: () => c().toggleHeading({ level: 1 }).run() },
      { icon: Heading2, label: "Heading 2", keys: "Ctrl+Alt+2", active: s.h2, run: () => c().toggleHeading({ level: 2 }).run() },
      { icon: Pilcrow, label: "Paragraph", keys: "Ctrl+Alt+0", active: s.paragraph, run: () => c().setParagraph().run() },
    ],
    [
      { icon: List, label: "Bullet list", keys: "Ctrl+Shift+8", active: s.bullet, run: () => c().toggleBulletList().run() },
      { icon: ListOrdered, label: "Numbered list", keys: "Ctrl+Shift+7", active: s.ordered, run: () => c().toggleOrderedList().run() },
    ],
  ];
  return (
    <div role="toolbar" aria-label="Formatting" className="mx-auto flex max-w-[864px] flex-wrap items-center gap-y-1 px-2 pb-2 sm:gap-1 sm:px-6">
      {groups.map((group, gi) => (
        <div key={gi} className="flex shrink-0 items-center sm:gap-0.5">
          {gi > 0 && <span aria-hidden className="mx-1 h-5 w-px bg-line max-[359px]:hidden sm:mx-1.5" />}
          {group.map(({ icon: Icon, label, keys, active, run }) => (
            <span key={label} className="group/tip relative">
              <button
                type="button"
                aria-label={label}
                aria-keyshortcuts={keys.replace("Ctrl", "Control")}
                aria-pressed={active}
                onMouseDown={(e) => e.preventDefault()} // keep editor focus + selection
                onClick={run}
                className={`grid h-8 w-8 place-items-center rounded-sm max-sm:h-10 max-sm:w-10 transition-colors duration-150 ${active ? "bg-accent-soft text-accent" : "text-muted hover:bg-subtle hover:text-ink"}`}
              >
                <Icon aria-hidden size={17} strokeWidth={active ? 2.25 : 1.75} />
              </button>
              <span
                role="tooltip"
                className="pointer-events-none invisible absolute top-full left-1/2 z-30 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-sm bg-ink px-2 py-1 text-xs text-white opacity-0 transition-[opacity,visibility] duration-150 group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100 max-sm:hidden"
              >
                {label} <span className="text-white/65">{keys}</span>
              </span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
