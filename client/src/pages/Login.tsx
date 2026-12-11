import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../auth";
import { Avatar, Wordmark, btn, field } from "../ui";

const DEMO = ["Alice", "Bob", "Carol"];

export default function Login() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function submit(e: string, p: string) {
    setBusy(true);
    setError("");
    try {
      await login(e, p);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-start justify-center bg-canvas px-5 pt-[12vh] pb-16 sm:items-center sm:pt-0">
      <div className="w-full max-w-[380px]">
        <header className="mb-10 text-center">
          <Wordmark className="text-[32px]" />
          <p className="mt-3 text-[15px] text-muted">Write, format and share documents with your team.</p>
        </header>

        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            submit(email, password);
          }}
          className="space-y-5"
        >
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-[13px] font-medium text-ink">Email</label>
            <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-[13px] font-medium text-ink">Password</label>
            <input id="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
          </div>
          {error && (
            <p role="alert" className="rounded-sm bg-danger-soft px-3 py-2 text-[13px] text-danger">
              {error}
            </p>
          )}
          <button disabled={busy} className={`${btn.primary} h-10 w-full`}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="mt-10">
          <div className="mb-3 flex items-center gap-3 text-xs text-faint">
            <span className="h-px flex-1 bg-line" />
            Or use a demo account
            <span className="h-px flex-1 bg-line" />
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-surface">
            {DEMO.map((name) => {
              const demoEmail = `${name.toLowerCase()}@demo.com`;
              return (
                <li key={name}>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Log in as ${name}`}
                    onClick={() => submit(demoEmail, "demo1234")}
                    className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-subtle focus-visible:-outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Avatar name={name} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink">{name}</span>
                      <span className="block truncate text-[13px] text-muted">{demoEmail}</span>
                    </span>
                    <ArrowRight aria-hidden size={16} strokeWidth={1.75} className="text-faint transition-colors duration-150 group-hover:text-ink" />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-center text-xs text-faint">All demo accounts use the password demo1234.</p>
        </div>
      </div>
    </main>
  );
}
