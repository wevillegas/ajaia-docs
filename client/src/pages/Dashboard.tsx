import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router";
import { AlertCircle, FileText, Loader2, Plus, Trash2, Upload, Users } from "lucide-react";
import { api, relativeTime, type Doc, type DocSummary } from "../api";
import { Avatar, RoleBadge, btn } from "../ui";

type Lists = { owned: DocSummary[]; shared: DocSummary[] };

export default function Dashboard() {
  const navigate = useNavigate();
  const [lists, setLists] = useState<Lists | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const load = () => api<Lists>("/documents").then(setLists, (e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  async function create() {
    setCreating(true);
    try {
      const { document } = await api<{ document: Doc }>("/documents", { method: "POST", body: {} });
      navigate(`/documents/${document.id}`);
    } catch (e) {
      setError((e as Error).message);
      setCreating(false);
    }
  }

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again after an error
    if (!file) return;
    setImporting(true);
    setImportError("");
    try {
      const body = new FormData();
      body.append("file", file);
      const { document } = await api<{ document: Doc }>("/documents/import", { method: "POST", body });
      navigate(`/documents/${document.id}`);
    } catch (err) {
      setImportError((err as Error).message);
      setImporting(false);
    }
  }

  async function remove(doc: DocSummary) {
    if (!window.confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
    try {
      await api(`/documents/${doc.id}`, { method: "DELETE" });
      setLists((l) => l && { ...l, owned: l.owned.filter((d) => d.id !== doc.id) });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 pt-10 pb-20 sm:px-8 sm:pt-14">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-[34px] leading-none tracking-[-0.015em] text-ink">Documents</h1>
        <div className="flex w-full gap-2 sm:w-auto">
          <input ref={fileInput} type="file" accept=".txt,.md,.docx" onChange={importFile} className="hidden" aria-hidden tabIndex={-1} />
          <button onClick={() => fileInput.current?.click()} disabled={importing} aria-describedby="import-hint" className={`${btn.secondary} flex-1 sm:flex-none`}>
            {importing ? <Loader2 aria-hidden size={15} strokeWidth={1.75} className="animate-spin" /> : <Upload aria-hidden size={15} strokeWidth={1.75} />}
            {importing ? "Importing…" : "Import file"}
          </button>
          <button onClick={create} disabled={creating} className={`${btn.primary} flex-1 sm:flex-none`}>
            <Plus aria-hidden size={16} strokeWidth={2} />
            {creating ? "Creating…" : "New document"}
          </button>
        </div>
        <p id="import-hint" className="-mt-2 w-full text-xs text-pretty text-faint sm:text-right">
          {importError ? (
            <span role="alert" className="inline-flex items-start gap-1.5 text-left text-danger">
              <AlertCircle aria-hidden size={13} strokeWidth={2} className="mt-px shrink-0" />
              {importError}
            </span>
          ) : (
            "Supported: .txt, .md, .docx · max 2 MB"
          )}
        </p>
      </div>

      {error && (
        <p role="alert" className="mb-8 flex items-center gap-2 rounded-sm bg-danger-soft px-3 py-2.5 text-sm text-danger">
          <AlertCircle aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />
          {error}
        </p>
      )}

      {!lists ? (
        !error && <ListSkeleton />
      ) : (
        <div className="space-y-12">
          <Section
            title="My documents"
            docs={lists.owned}
            onDelete={remove}
            empty={{ icon: FileText, title: "No documents yet", body: "Create your first document with New document. It saves as you type." }}
          />
          <Section
            title="Shared with me"
            docs={lists.shared}
            empty={{ icon: Users, title: "Nothing shared with you", body: "When someone shares a document with you, it appears here." }}
          />
        </div>
      )}
    </main>
  );
}

const cols = "sm:grid sm:grid-cols-[minmax(0,1fr)_200px_120px_40px] sm:items-center sm:gap-4";

function Section({
  title,
  docs,
  empty,
  onDelete,
}: {
  title: string;
  docs: DocSummary[];
  empty: { icon: typeof FileText; title: string; body: string };
  onDelete?: (d: DocSummary) => void;
}) {
  const Icon = empty.icon;
  return (
    <section>
      <h2 className="mb-3 flex items-baseline gap-2 text-sm font-semibold text-ink">
        {title}
        {docs.length > 0 && <span className="text-[13px] font-normal text-faint tabular-nums">{docs.length}</span>}
      </h2>
      {docs.length === 0 ? (
        <div className="flex flex-col items-center rounded-md border border-dashed border-line-strong px-6 py-12 text-center">
          <span className="mb-4 grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-faint">
            <Icon aria-hidden size={18} strokeWidth={1.5} />
          </span>
          <p className="text-[15px] font-medium text-ink">{empty.title}</p>
          <p className="mt-1 max-w-sm text-sm text-balance text-muted">{empty.body}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-line bg-surface">
          <div aria-hidden className={`hidden border-b border-line px-4 py-2.5 text-xs text-faint ${cols}`}>
            <span>Title</span>
            <span>Owner</span>
            <span>Updated</span>
            <span />
          </div>
          <ul className="divide-y divide-line">
            {docs.map((d) => (
              <li key={d.id} className={`group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 transition-colors duration-150 hover:bg-canvas sm:py-3.5 ${cols}`}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <FileText aria-hidden size={18} strokeWidth={1.5} className="shrink-0 text-faint" />
                  <div className="min-w-0">
                    {/* Stretched link: the whole row opens the document. */}
                    <Link to={`/documents/${d.id}`} className="block truncate font-serif text-[17px] leading-snug text-ink after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-[inherit] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">
                      {d.title}
                    </Link>
                  </div>
                </div>
                {/* Mobile: second line under the title (pl = icon + gap). sm+: the Owner column. */}
                <div className="col-start-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 pl-[30px] sm:col-auto sm:flex-nowrap sm:pl-0">
                  <span className="min-w-0 truncate text-[13px] text-faint sm:hidden">
                    {d.role === "owner" ? "You" : d.owner.name} · {relativeTime(d.updatedAt)}
                  </span>
                  <span className="hidden min-w-0 items-center gap-2 sm:flex">
                    <Avatar name={d.owner.name} size="sm" />
                    <span className="truncate text-sm text-muted">{d.role === "owner" ? "You" : d.owner.name}</span>
                  </span>
                  {d.role !== "owner" && <RoleBadge role={d.role} />}
                </div>
                <span className="hidden text-sm text-faint tabular-nums sm:block">{relativeTime(d.updatedAt)}</span>
                <span className="relative z-10 col-start-2 row-span-2 row-start-1 flex justify-end sm:col-auto sm:row-auto">
                  {onDelete && (
                    <button
                      onClick={() => onDelete(d)}
                      aria-label={`Delete ${d.title}`}
                      className={`${btn.icon} hover:bg-danger-soft hover:text-danger [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100`}
                    >
                      <Trash2 aria-hidden size={16} strokeWidth={1.75} />
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function ListSkeleton() {
  return (
    <div role="status" className="overflow-hidden rounded-md border border-line bg-surface">
      <span className="sr-only">Loading documents…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 border-b border-line px-4 py-4 last:border-0">
          <span className="h-[18px] w-[18px] animate-pulse rounded-sm bg-subtle" />
          <span className="h-3.5 animate-pulse rounded-sm bg-subtle" style={{ width: `${40 - i * 8}%` }} />
        </div>
      ))}
    </div>
  );
}
