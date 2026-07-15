import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { format } from "date-fns";
import { Megaphone, Send } from "lucide-react";

export const Route = createFileRoute("/_authenticated/announcements")({
  component: AnnouncementsPage,
});

const schema = z.object({
  title: z.string().trim().min(1, "Title required").max(140),
  body: z.string().trim().min(1, "Body required").max(4000),
  audience: z.enum(["all", "premium", "beta"]),
});

function AnnouncementsPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ title: "", body: "", audience: "all" as const });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { data: items = [] } = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("announcements")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async (payload: z.infer<typeof schema>) => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not signed in");
      const { error } = await supabase.from("announcements").insert({
        ...payload,
        status: "in_review",
        user_id: userData.user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Sent to review");
      setForm({ title: "", body: "", audience: "all" });
      qc.invalidateQueries({ queryKey: ["announcements"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const publish = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("announcements")
        .update({ status: "published" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Published");
      qc.invalidateQueries({ queryKey: ["announcements"] });
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] = i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    create.mutate(parsed.data);
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          Broadcast
        </p>
        <h1 className="mt-2 font-serif text-4xl font-medium">Announcements</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <form
          onSubmit={submit}
          className="lg:col-span-2 bg-surface rounded-2xl ring-1 ring-border p-6 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <Megaphone className="size-5 text-brand" />
            <h3 className="font-medium">Draft announcement</h3>
          </div>
          <div>
            <input
              className="input"
              placeholder="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            {errors.title && <p className="mt-1 text-xs text-destructive">{errors.title}</p>}
          </div>
          <div>
            <textarea
              rows={6}
              className="input resize-none"
              placeholder="What's the announcement?"
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
            />
            {errors.body && <p className="mt-1 text-xs text-destructive">{errors.body}</p>}
          </div>
          <select
            className="input"
            value={form.audience}
            onChange={(e) => setForm({ ...form, audience: e.target.value as typeof form.audience })}
          >
            <option value="all">Everyone</option>
            <option value="premium">Premium members</option>
            <option value="beta">Beta testers</option>
          </select>
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 bg-brand text-brand-foreground rounded-lg py-2.5 text-sm font-medium hover:brightness-110"
          >
            <Send className="size-4" /> Send for review
          </button>
        </form>

        <div className="lg:col-span-3 space-y-3">
          <h3 className="font-medium">History</h3>
          {items.length === 0 && (
            <div className="rounded-2xl ring-1 ring-border p-8 text-center text-sm text-muted-foreground">
              No announcements yet.
            </div>
          )}
          {items.map((a) => (
            <div key={a.id} className="bg-surface rounded-xl ring-1 ring-border p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                        a.status === "published"
                          ? "bg-[color:var(--success)]/10 text-[color:var(--success)]"
                          : a.status === "in_review"
                            ? "bg-[color:var(--warning)]/15 text-[color:var(--warning)]"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {a.status.replace("_", " ")}
                    </span>
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      {a.audience}
                    </span>
                  </div>
                  <p className="font-serif text-lg leading-snug">{a.title}</p>
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{a.body}</p>
                  <p className="text-[10px] text-muted-foreground mt-2">
                    {format(new Date(a.created_at), "MMM d, yyyy · h:mm a")}
                  </p>
                </div>
                {a.status !== "published" && (
                  <button
                    onClick={() => publish.mutate(a.id)}
                    className="text-xs font-semibold uppercase tracking-wider text-brand hover:underline shrink-0"
                  >
                    Publish
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        .input { width: 100%; padding: 0.5rem 0.75rem; background: var(--muted); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.875rem; outline: none; }
        .input:focus { border-color: var(--brand); box-shadow: 0 0 0 3px oklch(from var(--brand) l c h / 0.15); }
      `}</style>
    </div>
  );
}
