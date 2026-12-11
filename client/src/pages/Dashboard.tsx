import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { api, relativeTime, type Doc, type DocSummary } from "../api";

type Lists = { owned: DocSummary[]; shared: DocSummary[] };

export default function Dashboard() {
  const navigate = useNavigate();
  const [lists, setLists] = useState<Lists | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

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
    <main className="mx-auto max-w-4xl px-6 py-8">
      <div className="mb-8 flex gap-3">
        <button onClick={create} disabled={creating} className="rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-60">
          {creating ? "Creating…" : "+ New document"}
        </button>
        <button disabled title="Coming soon" className="cursor-not-allowed rounded border border-gray-300 px-4 py-2 text-gray-400">
          Import file
        </button>
      </div>
      {error && <p role="alert" className="mb-4 rounded bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {!lists ? (
        !error && <p className="text-gray-500">Loading documents…</p>
      ) : (
        <>
          <Section title="My documents" docs={lists.owned} empty="You have no documents yet. Create one to get started." onDelete={remove} />
          <Section title="Shared with me" docs={lists.shared} empty="Nothing has been shared with you yet." />
        </>
      )}
    </main>
  );
}

function Section({ title, docs, empty, onDelete }: { title: string; docs: DocSummary[]; empty: string; onDelete?: (d: DocSummary) => void }) {
  return (
    <section className="mb-10">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">{title}</h2>
      {docs.length === 0 ? (
        <p className="rounded border border-dashed border-gray-300 bg-white px-4 py-6 text-center text-sm text-gray-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-gray-200 rounded border border-gray-200 bg-white">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center gap-4 px-4 py-3 hover:bg-gray-50">
              <Link to={`/documents/${d.id}`} className="min-w-0 flex-1">
                <p className="truncate font-medium text-gray-800">{d.title}</p>
                <p className="text-xs text-gray-500">
                  {d.role !== "owner" && `${d.owner.name} · `}Updated {relativeTime(d.updatedAt)}
                </p>
              </Link>
              {d.role !== "owner" && <RoleBadge role={d.role} />}
              {onDelete && (
                <button onClick={() => onDelete(d)} aria-label={`Delete ${d.title}`} className="rounded px-2 py-1 text-sm text-gray-500 hover:bg-red-50 hover:text-red-600">
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function RoleBadge({ role }: { role: "editor" | "viewer" }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${role === "editor" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"}`}>
      {role === "editor" ? "Editor" : "Viewer"}
    </span>
  );
}
