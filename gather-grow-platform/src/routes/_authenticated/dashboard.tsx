import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ArrowUpRight, TrendingUp, Users, Zap, Sparkles } from "lucide-react";
import { format } from "date-fns";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const { data: posts = [] } = useQuery({
    queryKey: ["dashboard-posts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("posts")
        .select("*")
        .order("scheduled_at", { ascending: true, nullsFirst: false })
        .limit(6);
      if (error) throw error;
      return data;
    },
  });

  const { data: events = [] } = useQuery({
    queryKey: ["dashboard-events"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("calendar_events")
        .select("*")
        .order("starts_at", { ascending: false })
        .limit(4);
      if (error) throw error;
      return data;
    },
  });

  const scheduledCount = posts.filter((p) => p.status === "scheduled").length;
  const draftCount = posts.filter((p) => p.status === "draft").length;

  const chartBars = [40, 55, 45, 70, 60, 85, 95, 80];

  return (
    <div className="space-y-8">
      {/* Hero header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Overview
          </p>
          <h1 className="mt-2 font-serif text-4xl font-medium text-foreground">
            Your community, at a glance.
          </h1>
        </div>
        <Link
          to="/posts"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand hover:underline"
        >
          Compose a post <ArrowUpRight className="size-3.5" />
        </Link>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KpiCard icon={Users} label="Active Members" value="12,840" delta="+12%" tone="up" />
        <KpiCard
          icon={TrendingUp}
          label="Content Reach"
          value="89.2k"
          delta="+4.1k"
          tone="up"
        />
        <KpiCard
          icon={Zap}
          label="Scheduled Posts"
          value={String(scheduledCount)}
          delta={`${draftCount} drafts`}
          tone="neutral"
        />
      </div>

      {/* Chart + activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 bg-surface rounded-2xl ring-1 ring-border overflow-hidden flex flex-col">
          <div className="p-6 border-b border-border flex items-center justify-between">
            <div>
              <h4 className="font-medium text-foreground">Community Growth</h4>
              <p className="text-xs text-muted-foreground mt-0.5">Members joined per week</p>
            </div>
            <select className="bg-transparent text-xs font-medium text-muted-foreground outline-none">
              <option>Last 8 weeks</option>
              <option>Last quarter</option>
            </select>
          </div>
          <div className="flex-1 p-8 flex items-end justify-between gap-3 h-64">
            {chartBars.map((h, i) => (
              <div
                key={i}
                style={{ height: `${h}%` }}
                className={`w-full rounded-t-lg transition-all ${
                  i === chartBars.length - 2 ? "bg-brand" : "bg-muted hover:bg-brand/20"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <h4 className="font-medium text-foreground">Recent Events</h4>
          <div className="space-y-3">
            {events.length === 0 && (
              <div className="rounded-xl ring-1 ring-border p-4 text-sm text-muted-foreground">
                No events yet. Schedule one on the calendar.
              </div>
            )}
            {events.map((e) => (
              <div key={e.id} className="bg-muted/40 p-4 rounded-xl ring-1 ring-border">
                <p className="text-sm text-foreground">{e.title}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {format(new Date(e.starts_at), "MMM d, h:mm a")} · {e.event_type}
                </p>
              </div>
            ))}
            <QuickAction />
          </div>
        </div>
      </div>

      {/* Upcoming posts table */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-medium text-foreground">Upcoming Posts</h4>
          <Link
            to="/calendar"
            className="text-xs font-semibold text-brand tracking-wide uppercase"
          >
            View Calendar
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[11px] font-medium text-muted-foreground uppercase tracking-widest">
                <th className="pb-4 pl-0">Post Title</th>
                <th className="pb-4">Channel</th>
                <th className="pb-4">Schedule</th>
                <th className="pb-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {posts.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                    No posts yet. Create your first from the Posts page.
                  </td>
                </tr>
              )}
              {posts.map((p) => (
                <tr key={p.id}>
                  <td className="py-4 pl-0 font-medium text-sm">{p.title}</td>
                  <td className="py-4 text-sm text-muted-foreground capitalize">{p.channel}</td>
                  <td className="py-4 text-sm text-muted-foreground">
                    {p.scheduled_at ? format(new Date(p.scheduled_at), "MMM d, h:mm a") : "—"}
                  </td>
                  <td className="py-4 text-right">
                    <StatusPill status={p.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  delta,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  delta: string;
  tone: "up" | "down" | "neutral";
}) {
  const toneClass =
    tone === "up"
      ? "text-[color:var(--success)]"
      : tone === "down"
        ? "text-destructive"
        : "text-muted-foreground";
  return (
    <div className="bg-surface p-6 rounded-2xl ring-1 ring-border">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-sm">{label}</span>
        <Icon className="size-4 text-muted-foreground" />
      </div>
      <div className="flex items-baseline gap-2 mt-2">
        <h3 className="text-3xl font-serif font-medium text-foreground leading-none">{value}</h3>
        <span className={`text-xs font-medium ${toneClass}`}>{delta}</span>
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    scheduled: "bg-brand/10 text-brand",
    published: "bg-[color:var(--success)]/10 text-[color:var(--success)]",
    draft: "bg-muted text-muted-foreground",
    archived: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${map[status] ?? map.draft}`}
    >
      {status}
    </span>
  );
}

function QuickAction() {
  return (
    <Link
      to="/announcements"
      className="block bg-brand/5 ring-1 ring-brand/20 p-4 rounded-xl hover:bg-brand/10 transition"
    >
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-brand" />
        <p className="text-sm font-medium text-foreground">Publish an announcement</p>
      </div>
      <p className="text-xs text-muted-foreground mt-1">
        Push a message to your whole community in seconds.
      </p>
    </Link>
  );
}
