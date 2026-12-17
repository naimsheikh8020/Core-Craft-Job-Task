"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/components/ui/Toast";
import { NAVIGATION } from "@/lib/constants";

export function Sidebar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const { announce } = useToast();
  if (!user) return null;

  const items = NAVIGATION[user.role];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark small-mark">CC</div>
        <div><strong>Core Craft</strong><span>Academic platform</span></div>
      </div>
      <div className="workspace-label">{user.role} WORKSPACE</div>
      <nav className="side-nav">
        {items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className={pathname.startsWith(item.href) ? "nav-link selected" : "nav-link"}
          >
            <span className="nav-dot" />{item.label}
          </Link>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="connection-indicator"><span className="online-dot" /> Secure workspace</div>
        <button
          className="nav-link signout"
          onClick={async () => {
            await logout();
            announce("success", "Signed out.");
            router.replace("/login");
          }}
          type="button"
        >
          <span className="nav-dot" />Sign out
        </button>
      </div>
    </aside>
  );
}