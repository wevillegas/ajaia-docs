import { createContext, useContext, useState, type ReactNode } from "react";
import { Link, Navigate, Outlet, useNavigate } from "react-router";
import { api, session, type User } from "./api";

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
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-6 py-3">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold text-gray-800">
          <span className="grid h-7 w-7 place-items-center rounded bg-blue-600 text-sm text-white">A</span>
          Ajaia Docs
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-gray-700">{user.name}</span>
          <button onClick={logout} className="rounded px-3 py-1.5 text-gray-600 hover:bg-gray-100">
            Log out
          </button>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
