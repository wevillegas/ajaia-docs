import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, type Doc, type Share, type User } from "../api";

type ShareRole = Share["role"];

export default function ShareModal({ docId, onClose }: { docId: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [users, setUsers] = useState<User[] | null>(null);
  const [shares, setShares] = useState<Share[]>([]);
  const [selected, setSelected] = useState("");
  const [role, setRole] = useState<ShareRole>("VIEWER");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadShares = () => api<{ document: Doc }>(`/documents/${docId}`).then((r) => setShares(r.document.shares ?? []));

  useEffect(() => {
    dialog.current?.showModal();
    Promise.all([api<{ users: User[] }>("/users").then((r) => setUsers(r.users)), loadShares()]).catch((e) => setError(e.message));
  }, []);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
      await loadShares();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const share = (email: string, r: ShareRole) => api(`/documents/${docId}/shares`, { method: "POST", body: { email, role: r } });
  const available = users?.filter((u) => !shares.some((s) => s.userId === u.id)) ?? [];

  function add(e: FormEvent) {
    e.preventDefault();
    const user = available.find((u) => u.id === selected);
    if (!user) return;
    setSelected(""); // clear now, not after the request, so a quick next pick isn't wiped
    run(() => share(user.email, role));
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
      aria-labelledby="share-title"
      className="m-auto w-full max-w-lg rounded-lg p-0 shadow-xl backdrop:bg-black/40"
    >
      <div className="p-6">
        <h2 id="share-title" className="mb-4 text-lg font-semibold text-gray-800">Share document</h2>
        {!users ? (
          <p className="text-sm text-gray-500">{error || "Loading…"}</p>
        ) : (
          <>
            <form onSubmit={add} className="mb-6 flex gap-2">
              <select aria-label="Person" value={selected} onChange={(e) => setSelected(e.target.value)} className="min-w-0 flex-1 rounded border border-gray-300 px-2 py-2 text-sm">
                <option value="">{available.length ? "Choose a person…" : "Everyone already has access"}</option>
                {available.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                ))}
              </select>
              <RoleSelect value={role} onChange={setRole} label="Role for new person" />
              <button disabled={!selected || busy} className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">Share</button>
            </form>
            {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
            <h3 className="mb-2 text-sm font-medium text-gray-700">People with access</h3>
            {shares.length === 0 ? (
              <p className="text-sm text-gray-500">Only you can see this document.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {shares.map((s) => (
                  <li key={s.userId} className="flex items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-gray-800">{s.user.name}</p>
                      <p className="truncate text-xs text-gray-500">{s.user.email}</p>
                    </div>
                    <RoleSelect value={s.role} disabled={busy} label={`Role for ${s.user.name}`} onChange={(r) => run(() => share(s.user.email, r))} />
                    <button disabled={busy} onClick={() => run(() => api(`/documents/${docId}/shares/${s.userId}`, { method: "DELETE" }))} className="rounded px-2 py-1 text-sm text-gray-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50">
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        <div className="mt-6 text-right">
          <button onClick={() => dialog.current?.close()} className="rounded px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">Done</button>
        </div>
      </div>
    </dialog>
  );
}

function RoleSelect({ value, onChange, label, disabled }: { value: ShareRole; onChange: (r: ShareRole) => void; label: string; disabled?: boolean }) {
  return (
    <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as ShareRole)} className="rounded border border-gray-300 px-2 py-2 text-sm">
      <option value="VIEWER">Viewer</option>
      <option value="EDITOR">Editor</option>
    </select>
  );
}
