import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { EditorContent, useEditor, useEditorState, type Editor as TiptapEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit"; // v3 StarterKit already includes Underline
import { api, ApiError, type Doc } from "../api";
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
      <main className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="mb-2 text-2xl font-semibold text-gray-800">{notFound ? "Document not found" : "Something went wrong"}</h1>
        <p className="mb-6 text-gray-600">{notFound ? "It may have been deleted, or you don't have access to it." : error.message}</p>
        <Link to="/" className="text-blue-600 hover:underline">← Back to documents</Link>
      </main>
    );
  }
  if (!doc) return <p className="py-24 text-center text-gray-500">Loading document…</p>;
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
      <div className="sticky top-[57px] z-10 border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-2">
          <Link to="/" className="text-sm text-gray-500 hover:text-gray-800" aria-label="Back to documents">←</Link>
          <input
            value={title}
            readOnly={!canEdit}
            maxLength={200}
            aria-label="Document title"
            onChange={(e) => changeTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className="min-w-0 flex-1 rounded border border-transparent px-2 py-1 text-lg text-gray-800 hover:border-gray-300 focus:border-blue-500 focus:outline-none read-only:hover:border-transparent"
          />
          {canEdit && <SaveStatus status={status} onRetry={flush} />}
          {doc.role === "owner" && (
            <button onClick={() => setSharing(true)} className="rounded bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700">
              Share
            </button>
          )}
        </div>
        {canEdit ? (
          editor && <Toolbar editor={editor} />
        ) : (
          <p className="bg-amber-50 px-6 py-2 text-center text-sm text-amber-800">View only: {doc.owner.name} shared this document with you as a viewer.</p>
        )}
      </div>
      <main className="px-4 py-8">
        <div className="mx-auto min-h-[1056px] max-w-[816px] bg-white px-16 py-14 shadow-sm ring-1 ring-gray-200">
          <EditorContent editor={editor} />
        </div>
      </main>
      {sharing && <ShareModal docId={doc.id} onClose={() => setSharing(false)} />}
    </div>
  );
}

function SaveStatus({ status, onRetry }: { status: Status; onRetry: () => void }) {
  if (status === "error")
    return (
      <span role="status">
        <button onClick={onRetry} className="text-sm text-red-600 hover:underline">
          Error – retry
        </button>
      </span>
    );
  return (
    <span role="status" className="whitespace-nowrap text-sm text-gray-500">
      {status === "saved" ? "Saved" : "Saving…"}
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
  const buttons: [string, string, boolean, () => void, string?][] = [
    ["B", "Bold (Ctrl+B)", s.bold, () => c().toggleBold().run(), "font-bold"],
    ["I", "Italic (Ctrl+I)", s.italic, () => c().toggleItalic().run(), "italic"],
    ["U", "Underline (Ctrl+U)", s.underline, () => c().toggleUnderline().run(), "underline"],
    ["H1", "Heading 1", s.h1, () => c().toggleHeading({ level: 1 }).run()],
    ["H2", "Heading 2", s.h2, () => c().toggleHeading({ level: 2 }).run()],
    ["¶", "Paragraph", s.paragraph, () => c().setParagraph().run()],
    ["• List", "Bullet list", s.bullet, () => c().toggleBulletList().run()],
    ["1. List", "Numbered list", s.ordered, () => c().toggleOrderedList().run()],
  ];
  return (
    <div role="toolbar" aria-label="Formatting" className="mx-auto flex max-w-5xl flex-wrap gap-1 px-6 pb-2">
      {buttons.map(([label, name, active, run, cls]) => (
        <button
          key={name}
          type="button"
          title={name}
          aria-label={name}
          aria-pressed={active}
          onMouseDown={(e) => e.preventDefault()} // keep editor focus + selection
          onClick={run}
          className={`min-w-8 rounded px-2 py-1 text-sm ${cls ?? ""} ${active ? "bg-blue-100 text-blue-800" : "text-gray-700 hover:bg-gray-100"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
