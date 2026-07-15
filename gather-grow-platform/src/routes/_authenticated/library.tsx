import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Plus, ImageIcon, FileText, Palette, Trash2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/library")({
  component: LibraryPage,
});

const schema = z.object({
  name: z.string().trim().min(1, "Name required").max(80),
  kind: z.enum(["image", "template", "document"]),
  url: z.string().trim().max(500).optional().default(""),
  tags: z.string().trim().max(200).optional().default(""),
});

const kindIcon = {
  image: ImageIcon,
  template: Palette,
  document: FileText,
} as const;

function LibraryPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: "", kind: "image" as const, url: "", tags: "" });
  const [filter, setFilter] = useState<string>("all");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { data: assets = [] } = useQuery({
    queryKey: ["assets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assets")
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
      const tags = payload.tags
        ? payload.tags.split(",").map((t) => t.trim()).filter(Boolean)
        : [];
      const { error } = await supabase.from("assets").insert({
        user_id: userData.user.id,
        name: payload.name,
        kind: payload.kind,
        url: payload.url ?? "",
        tags,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Added to library");
      setForm({ name: "", kind: "image", url: "", tags: "" });
      qc.invalidateQueries({ queryKey: ["assets"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("assets").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["assets"] }),
  });

  const filtered = filter === "all" ? assets : assets.filter((a) => a.kind === filter);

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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Assets
          </p>
          <h1 className="mt-2 font-serif text-4xl font-medium">Library</h1>
        </div>
        <div className="flex gap-2">
          {["all", "image", "template", "document"].map((k) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`text-xs uppercase tracking-wider px-3 py-1.5 rounded-full ${
                filter === k
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={submit}
        className="bg-surface rounded-2xl ring-1 ring-border p-6 grid grid-cols-1 md:grid-cols-4 gap-3"
      >
        <div className="md:col-span-1">
          <input
            className="input"
            placeholder="Asset name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          {errors.name && <p className="mt-1 text-xs text-destructive">{errors.name}</p>}
        </div>
        <select
          className="input"
          value={form.kind}
          onChange={(e) => setForm({ ...form, kind: e.target.value as typeof form.kind })}
        >
          <option value="image">Image</option>
          <option value="template">Template</option>
          <option value="document">Document</option>
        </select>
        <input
          className="input md:col-span-1"
          placeholder="URL (optional)"
          value={form.url}
          onChange={(e) => setForm({ ...form, url: e.target.value })}
        />
        <div className="flex gap-2">
          <input
            className="input flex-1"
            placeholder="tags, comma, separated"
            value={form.tags}
            onChange={(e) => setForm({ ...form, tags: e.target.value })}
          />
          <button
            type="submit"
            className="bg-brand text-brand-foreground rounded-lg px-4 text-sm font-medium hover:brightness-110"
          >
            <Plus className="size-4" />
          </button>
        </div>
      </form>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.length === 0 && (
          <div className="col-span-full text-center text-sm text-muted-foreground py-16">
            No assets yet.
          </div>
        )}
        {filtered.map((a) => {
          const Icon = kindIcon[a.kind as keyof typeof kindIcon] ?? FileText;
          return (
            <div
              key={a.id}
              className="group bg-surface rounded-xl ring-1 ring-border overflow-hidden"
            >
              <div className="aspect-video bg-muted flex items-center justify-center relative">
                {a.url && a.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.url} alt={a.name} className="w-full h-full object-cover" />
                ) : (
                  <Icon className="size-8 text-muted-foreground" />
                )}
                <button
                  onClick={() => remove.mutate(a.id)}
                  className="absolute top-2 right-2 p-1.5 bg-background/80 rounded-md opacity-0 group-hover:opacity-100 transition"
                  aria-label="Delete"
                >
                  <Trash2 className="size-3.5 text-destructive" />
                </button>
              </div>
              <div className="p-3">
                <p className="text-sm font-medium truncate">{a.name}</p>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">
                  {a.kind}
                </p>
                {a.tags?.length ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {a.tags.slice(0, 3).map((t: string) => (
                      <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-muted">
                        {t}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <style>{`
        .input {
          width: 100%;
          padding: 0.5rem 0.75rem;
          background: var(--muted);
          border: 1px solid var(--border);
          border-radius: 0.5rem;
          font-size: 0.875rem;
          outline: none;
        }
        .input:focus { border-color: var(--brand); box-shadow: 0 0 0 3px oklch(from var(--brand) l c h / 0.15); }
      `}</style>
    </div>
  );
}
