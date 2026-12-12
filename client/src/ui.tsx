import type { ReactNode, SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";

// Shared visual vocabulary: one shape per control role, used on every screen.
// Below sm every control grows to 40px so it is a comfortable touch target.
const base = "inline-flex items-center justify-center gap-2 rounded-sm text-sm font-medium transition-colors duration-150 ease-out disabled:cursor-not-allowed";
export const btn = {
  primary: `${base} h-9 max-sm:h-10 px-4 bg-accent text-white hover:bg-accent-hover disabled:bg-accent/45`,
  secondary: `${base} h-9 max-sm:h-10 px-4 border border-line-strong bg-surface text-ink hover:bg-subtle disabled:border-line disabled:text-faint disabled:hover:bg-surface`,
  ghost: `${base} h-9 max-sm:h-10 px-3 text-muted hover:bg-subtle hover:text-ink disabled:opacity-50`,
  icon: `${base} h-8 w-8 max-sm:h-10 max-sm:w-10 text-muted hover:bg-subtle hover:text-ink disabled:opacity-50`,
};
export const field = "h-10 w-full rounded-sm border border-line-strong bg-surface px-3 text-[15px] text-ink placeholder:text-faint transition-colors duration-150 hover:border-faint focus-visible:border-accent";

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-serif text-[22px] leading-none tracking-[-0.01em] text-ink ${className}`}>
      Ajaia <span className="italic text-muted">Docs</span>
    </span>
  );
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const s = { sm: "h-6 w-6 text-[10px]", md: "h-8 w-8 text-xs", lg: "h-9 w-9 text-[13px]" }[size];
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center rounded-full border border-line bg-subtle font-medium text-muted ${s}`}>
      {initials(name)}
    </span>
  );
}

export function RoleBadge({ role }: { role: "editor" | "viewer" }) {
  return (
    <span className={`inline-flex h-5 items-center rounded-sm px-1.5 text-[11px] font-medium ${role === "editor" ? "bg-accent-soft text-accent" : "border border-line text-muted"}`}>
      {role === "editor" ? "Editor" : "Viewer"}
    </span>
  );
}

export function Select({ className = "", children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <span className={`relative inline-flex ${className}`}>
      <select
        {...props}
        className="h-9 max-sm:h-10 w-full appearance-none rounded-sm border border-line-strong bg-surface py-0 pl-3 pr-8 text-sm text-ink transition-colors duration-150 hover:border-faint focus-visible:border-accent disabled:cursor-not-allowed disabled:text-faint"
      >
        {children}
      </select>
      <ChevronDown aria-hidden size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-faint" />
    </span>
  );
}
