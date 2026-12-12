import { createContext, useContext, useState, type ReactNode } from "react";
import { Link, Navigate, Outlet, useNavigate } from "react-router";
import { LogOut } from "lucide-react";
import { api, session, type User } from "./api";
import { Avatar, Wordmark, btn } from "./ui";

type Auth = { user: User | null; login: (email: string, password: string) => Promise<void>; logout: () => void };
const AuthContext = createContext<Auth>(null!);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState(session.user);
  const navigate = useNavigate();

  async function login(email: string, password: string) {
    const { token, user } = await api<{ token: string; user: User }>("/auth/login", { method: "POST", body: { email, password } });
    session.save(token, user);
    setUser(user);
    navigate("/");
  }

  function logout() {
    session.clear();
    setUser(null);
    navigate("/login");
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export function ProtectedLayout() {
  const { user, logout } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-30 h-14 border-b border-line bg-surface">
        <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="-mx-1 inline-flex h-10 shrink-0 items-center rounded-sm px-1" aria-label="Ajaia Docs, all documents">
            <Wordmark />
          </Link>
          <div className="flex min-w-0 items-center gap-1 sm:gap-3">
            <span className="flex min-w-0 items-center gap-2.5 text-sm text-ink">
              <Avatar name={user.name} size="sm" />
              <span className="max-w-[40vw] truncate sm:max-w-[16rem]">{user.name}</span>
            </span>
            <span aria-hidden className="hidden h-5 w-px bg-line sm:block" />
            <button onClick={logout} className={`${btn.ghost} shrink-0 max-sm:w-10 max-sm:px-0`}>
              <LogOut aria-hidden size={15} strokeWidth={1.75} />
              <span className="max-sm:sr-only">Log out</span>
            </button>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
