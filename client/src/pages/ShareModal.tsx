import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertCircle, X } from "lucide-react";
import { api, type Doc, type Share, type User } from "../api";
import { Avatar, Select, btn } from "../ui";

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
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[480px] flex-col rounded-lg border border-line bg-surface p-0 text-ink shadow-modal backdrop:bg-ink/30 open:flex"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line py-3 pr-3 pl-4 sm:py-4 sm:pl-6">
        <h2 id="share-title" className="font-serif text-[22px] leading-tight tracking-[-0.01em]">Share document</h2>
        <button onClick={() => dialog.current?.close()} aria-label="Close" className={btn.icon}>
          <X aria-hidden size={17} strokeWidth={1.75} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-5 pb-6 sm:px-6">
        {!users ? (
          <p className="py-6 text-center text-sm text-muted">{error || "Loading…"}</p>
        ) : (
          <>
            <form onSubmit={add} className="grid gap-2 sm:flex">
              <Select aria-label="Person" value={selected} onChange={(e) => setSelected(e.target.value)} className="min-w-0 sm:flex-1">
                <option value="">{available.length ? "Choose a person…" : "Everyone already has access"}</option>
                {available.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                ))}
              </Select>
              <RoleSelect value={role} onChange={setRole} label="Role for new person" className="max-sm:w-full" />
              <button disabled={!selected || busy} className={btn.primary}>Share</button>
            </form>

            {error && (
              <p role="alert" className="mt-4 flex items-center gap-2 rounded-sm bg-danger-soft px-3 py-2 text-[13px] text-danger">
                <AlertCircle aria-hidden size={15} strokeWidth={1.75} className="shrink-0" />
                {error}
              </p>
            )}

            <h3 className="mt-7 mb-1 text-[13px] font-medium text-muted">People with access</h3>
            {shares.length === 0 ? (
              <p className="py-3 text-sm text-faint">Only you can see this document.</p>
            ) : (
              <ul className="divide-y divide-line">
                {shares.map((s) => (
                  <li key={s.userId} className="flex items-center gap-2 py-3 sm:gap-3">
                    <Avatar name={s.user.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{s.user.name}</p>
                      <p className="truncate text-[13px] text-muted">{s.user.email}</p>
                    </div>
                    <RoleSelect value={s.role} disabled={busy} label={`Role for ${s.user.name}`} onChange={(r) => run(() => share(s.user.email, r))} />
                    <button
                      disabled={busy}
                      aria-label={`Remove ${s.user.name}`}
                      onClick={() => run(() => api(`/documents/${docId}/shares/${s.userId}`, { method: "DELETE" }))}
                      className={`${btn.icon} hover:bg-danger-soft hover:text-danger`}
                    >
                      <X aria-hidden size={16} strokeWidth={1.75} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <div className="flex shrink-0 justify-end border-t border-line bg-canvas px-4 py-3 sm:px-6">
        <button onClick={() => dialog.current?.close()} className={`${btn.secondary} max-sm:w-full`}>Done</button>
      </div>
    </dialog>
  );
}

function RoleSelect({ value, onChange, label, disabled, className = "" }: { value: ShareRole; onChange: (r: ShareRole) => void; label: string; disabled?: boolean; className?: string }) {
  return (
    <Select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as ShareRole)} className={`w-[108px] shrink-0 ${className}`}>
      <option value="VIEWER">Viewer</option>
      <option value="EDITOR">Editor</option>
    </Select>
  );
}
