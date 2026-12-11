import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { useAuth } from "../auth";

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
    <div className="grid min-h-screen place-items-center bg-gray-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-gray-200 bg-white p-8 shadow-sm">
        <h1 className="mb-6 text-center text-2xl font-semibold text-gray-800">Sign in to Ajaia Docs</h1>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            submit(email, password);
          }}
          className="space-y-4"
        >
          <label className="block text-sm">
            <span className="text-gray-700">Email</span>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none" />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700">Password</span>
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none" />
          </label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <button disabled={busy} className="w-full rounded bg-blue-600 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-60">
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div className="mt-6 border-t border-gray-200 pt-4">
          <p className="mb-2 text-center text-xs text-gray-500">Demo accounts (password demo1234)</p>
          <div className="grid grid-cols-3 gap-2">
            {DEMO.map((name) => (
              <button key={name} disabled={busy} onClick={() => submit(`${name.toLowerCase()}@demo.com`, "demo1234")} className="rounded border border-gray-300 px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60">
                Log in as {name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
