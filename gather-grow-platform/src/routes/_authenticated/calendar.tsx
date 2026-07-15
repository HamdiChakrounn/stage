import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMemo, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/calendar")({
  component: CalendarPage,
});

function CalendarPage() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));

  const { data: posts = [] } = useQuery({
    queryKey: ["calendar-posts", month.toISOString()],
    queryFn: async () => {
      const from = startOfWeek(startOfMonth(month)).toISOString();
      const to = endOfWeek(endOfMonth(month)).toISOString();
      const { data, error } = await supabase
        .from("posts")
        .select("id,title,scheduled_at,status,channel")
        .not("scheduled_at", "is", null)
        .gte("scheduled_at", from)
        .lte("scheduled_at", to);
      if (error) throw error;
      return data;
    },
  });

  const { data: events = [] } = useQuery({
    queryKey: ["calendar-events", month.toISOString()],
    queryFn: async () => {
      const from = startOfWeek(startOfMonth(month)).toISOString();
      const to = endOfWeek(endOfMonth(month)).toISOString();
      const { data, error } = await supabase
        .from("calendar_events")
        .select("id,title,starts_at,event_type")
        .gte("starts_at", from)
        .lte("starts_at", to);
      if (error) throw error;
      return data;
    },
  });

  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(startOfMonth(month)),
        end: endOfWeek(endOfMonth(month)),
      }),
    [month],
  );

  function itemsForDay(day: Date) {
    const p = posts
      .filter((x) => x.scheduled_at && isSameDay(new Date(x.scheduled_at), day))
      .map((x) => ({ id: x.id, title: x.title, kind: "post" as const }));
    const e = events
      .filter((x) => isSameDay(new Date(x.starts_at), day))
      .map((x) => ({ id: x.id, title: x.title, kind: "event" as const }));
    return [...p, ...e];
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Schedule
          </p>
          <h1 className="mt-2 font-serif text-4xl font-medium">
            {format(month, "MMMM yyyy")}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMonth(subMonths(month, 1))}
            className="p-2 rounded-lg ring-1 ring-border hover:bg-muted"
            aria-label="Previous month"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            onClick={() => setMonth(startOfMonth(new Date()))}
            className="px-3 py-1.5 rounded-lg ring-1 ring-border hover:bg-muted text-xs font-medium"
          >
            Today
          </button>
          <button
            onClick={() => setMonth(addMonths(month, 1))}
            className="p-2 rounded-lg ring-1 ring-border hover:bg-muted"
            aria-label="Next month"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="bg-surface rounded-2xl ring-1 ring-border overflow-hidden">
        <div className="grid grid-cols-7 border-b border-border">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div
              key={d}
              className="p-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground text-center"
            >
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const items = itemsForDay(day);
            const inMonth = isSameMonth(day, month);
            const isToday = isSameDay(day, new Date());
            return (
              <div
                key={day.toISOString()}
                className={cn(
                  "min-h-28 p-2 border-b border-r border-border last:border-r-0",
                  !inMonth && "bg-muted/30",
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "text-xs font-medium",
                      isToday
                        ? "bg-brand text-brand-foreground rounded-full size-6 flex items-center justify-center"
                        : inMonth
                          ? "text-foreground"
                          : "text-muted-foreground",
                    )}
                  >
                    {format(day, "d")}
                  </span>
                </div>
                <div className="mt-1 space-y-1">
                  {items.slice(0, 3).map((it) => (
                    <div
                      key={it.id}
                      className={cn(
                        "text-[10px] px-1.5 py-0.5 rounded truncate",
                        it.kind === "post"
                          ? "bg-brand/10 text-brand"
                          : "bg-[color:var(--warning)]/15 text-[color:var(--warning)]",
                      )}
                    >
                      {it.title}
                    </div>
                  ))}
                  {items.length > 3 && (
                    <p className="text-[10px] text-muted-foreground">+{items.length - 3} more</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
