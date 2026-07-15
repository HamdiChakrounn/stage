import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  FileText,
  Library,
  Megaphone,
  Settings,
  CreditCard,
  LogOut,
  Menu,
  X,
  Plus,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/calendar", label: "Content Calendar", icon: CalendarDays },
  { to: "/posts", label: "Posts", icon: FileText },
  { to: "/library", label: "Asset Library", icon: Library },
  { to: "/announcements", label: "Announcements", icon: Megaphone },
] as const;

const admin = [
  { to: "/config", label: "Configuration", icon: Settings },
  { to: "/subscription", label: "Subscription", icon: CreditCard },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [email, setEmail] = useState<string>("");
  const [company, setCompany] = useState<string>("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? "");
    });
    supabase
      .from("partners")
      .select("company_name,contact_name")
      .maybeSingle()
      .then(({ data }) => {
        if (data) setCompany(data.company_name || data.contact_name || "");
      });
  }, []);

  const currentLabel =
    [...nav, ...admin].find((i) => pathname.startsWith(i.to))?.label ?? "Workspace";

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 border-r border-border bg-sidebar flex flex-col transition-transform lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="p-6 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-brand ring-1 ring-brand flex items-center justify-center">
              <span className="text-brand-foreground font-semibold text-lg">C</span>
            </div>
            <span className="font-medium tracking-tight text-foreground">Community Manager</span>
          </Link>
          <button
            className="lg:hidden p-1 text-muted-foreground"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
          {nav.map((item) => {
            const active = pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                  active
                    ? "bg-sidebar-accent text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/50",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
          <div className="pt-6 pb-1 px-3 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
            Admin
          </div>
          {admin.map((item) => {
            const active = pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                  active
                    ? "bg-sidebar-accent text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/50",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          <div className="rounded-xl bg-zinc-900 dark:bg-zinc-950 p-4">
            <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-widest mb-2">
              Current Plan
            </p>
            <p className="text-zinc-50 text-sm font-medium mb-3">Growth Tier</p>
            <div className="h-1 w-full bg-zinc-800 rounded-full overflow-hidden mb-1">
              <div className="h-full w-3/4 bg-brand" />
            </div>
            <p className="text-[10px] text-zinc-500">7,402 / 10,000 members</p>
          </div>
          <button
            onClick={handleSignOut}
            className="mt-3 w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/50"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Main */}
      <main className="lg:pl-64">
        <header className="h-16 border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-20 px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 -ml-2 text-muted-foreground"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="size-5" />
            </button>
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              {currentLabel}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col items-end text-right">
              <span className="text-xs font-medium text-foreground">
                {company || email.split("@")[0]}
              </span>
              <span className="text-[10px] text-muted-foreground">{email}</span>
            </div>
            <Link
              to="/posts"
              className="flex items-center gap-2 bg-brand text-brand-foreground text-sm font-medium py-2 pr-3 pl-2 rounded-lg ring-1 ring-brand hover:brightness-110"
            >
              <div className="size-5 rounded-sm bg-brand-foreground/20 flex items-center justify-center">
                <Plus className="size-3" />
              </div>
              New Post
            </Link>
          </div>
        </header>
        <div className="p-4 sm:p-8 max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
