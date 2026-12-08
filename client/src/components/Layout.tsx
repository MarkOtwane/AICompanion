import { Link, useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/", label: "Dashboard" },
  { href: "/apps", label: "Apps" },
  { href: "/gaming", label: "Gaming" },
  { href: "/activities", label: "Activities" },
  { href: "/analytics", label: "Analytics" },
  { href: "/coach", label: "AI Coach" },
  { href: "/notifications", label: "Notifications" },
  { href: "/settings", label: "Settings" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [loc] = useLocation();
  const { user, logout } = useAuth();
  return (
    <div className="flex min-h-screen">
      <aside className="hidden md:flex w-60 flex-col border-r bg-card p-4">
        <div className="mb-6 text-lg font-semibold">MediaBot</div>
        <nav className="flex flex-col gap-1">
          {nav.map((n) => (
            <Link key={n.href} href={n.href}>
              <span className={cn("block rounded px-3 py-2 text-sm hover:bg-accent", loc === n.href && "bg-accent font-medium")}>{n.label}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-auto">
          <div className="text-sm mb-2">{user?.username}</div>
          <Button size="sm" variant="outline" onClick={logout}>Logout</Button>
        </div>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
