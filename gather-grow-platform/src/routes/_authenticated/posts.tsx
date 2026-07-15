import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import { Check, Loader2, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import {
  cmApi,
  getCurrentUserEmail,
  type ContentType,
  type Network,
  type PostResponse,
} from "@/integrations/cm-api/client";

export const Route = createFileRoute("/_authenticated/posts")({
  component: PostsPage,
});

const contentTypes: ContentType[] = [
  "LISTING_PROMO",
  "EXPERT_ADVICE",
  "INDUSTRY_NEWS_COMMENTARY",
  "CLIENT_SUCCESS_STORY",
  "ENGAGING_CONTENT",
  "EVENT_PROMO",
];

const networks: Network[] = ["LINKEDIN", "FACEBOOK", "INSTAGRAM"];

function PostsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    networks: ["LINKEDIN"] as Network[],
    contentType: "EXPERT_ADVICE" as ContentType,
    topic: "",
    additionalInstructions: "",
    plannedDate: "",
  });
  const [editing, setEditing] = useState<Record<number, string>>({});

  const { data: posts = [], isLoading, error } = useQuery({
    queryKey: ["cm-posts"],
    queryFn: async () => cmApi.listPosts(await getCurrentUserEmail()),
    retry: false,
  });

  const generate = useMutation({
    mutationFn: async () => {
      const userEmail = await getCurrentUserEmail();
      return cmApi.generatePosts({
        userEmail,
        networks: form.networks,
        contentType: form.contentType,
        topic: form.topic,
        additionalInstructions: form.additionalInstructions,
        plannedDate: form.plannedDate || undefined,
      });
    },
    onSuccess: (created) => {
      toast.success(`${created.length} post${created.length > 1 ? "s" : ""} generated`);
      setForm((current) => ({ ...current, topic: "", additionalInstructions: "" }));
      queryClient.invalidateQueries({ queryKey: ["cm-posts"] });
      queryClient.invalidateQueries({ queryKey: ["cm-statistics"] });
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  });

  const validate = usePostMutation((post, userEmail) => cmApi.validatePost(post.id, userEmail), {
    success: "Post ready to publish",
  });
  const reject = usePostMutation((post, userEmail) => cmApi.rejectPost(post.id, userEmail), {
    success: "Post rejected",
  });
  const alternative = usePostMutation((post, userEmail) => cmApi.alternative(post.id, userEmail), {
    success: "Alternative generated",
  });
  const edit = usePostMutation(
    (post, userEmail) => cmApi.editPost(post.id, userEmail, editing[post.id] ?? post.text),
    {
      success: "Post updated",
      onSuccess: (post) => setEditing((current) => ({ ...current, [post.id]: "" })),
    },
  );

  function toggleNetwork(network: Network) {
    setForm((current) => ({
      ...current,
      networks: current.networks.includes(network)
        ? current.networks.filter((item) => item !== network)
        : [...current.networks, network],
    }));
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            AI Content
          </p>
          <h1 className="mt-2 font-serif text-4xl font-medium">Posts</h1>
        </div>
        <Link to="/config" className="text-xs font-semibold uppercase tracking-wider text-brand hover:underline">
          Update CM configuration
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (form.networks.length === 0) {
              toast.error("Select at least one network");
              return;
            }
            generate.mutate();
          }}
          className="lg:col-span-2 bg-surface rounded-2xl ring-1 ring-border p-6 space-y-4 h-fit"
        >
          <div>
            <h3 className="font-medium">Generate Content</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Posts are generated for validation, never published automatically.
            </p>
          </div>

          <Field label="Networks">
            <div className="grid grid-cols-3 gap-2">
              {networks.map((network) => (
                <button
                  key={network}
                  type="button"
                  onClick={() => toggleNetwork(network)}
                  className={`rounded-lg px-2 py-2 text-xs ring-1 transition ${
                    form.networks.includes(network)
                      ? "bg-brand text-brand-foreground ring-brand"
                      : "bg-muted ring-border hover:bg-muted/70"
                  }`}
                >
                  {label(network)}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Content type">
            <select
              className="input"
              value={form.contentType}
              onChange={(event) => setForm({ ...form, contentType: event.target.value as ContentType })}
            >
              {contentTypes.map((type) => (
                <option key={type} value={type}>
                  {label(type)}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Topic or source data">
            <textarea
              rows={4}
              className="input resize-none"
              value={form.topic}
              onChange={(event) => setForm({ ...form, topic: event.target.value })}
              placeholder="Listing, event, industry news, client success context..."
            />
          </Field>

          <Field label="Additional instructions">
            <textarea
              rows={3}
              className="input resize-none"
              value={form.additionalInstructions}
              onChange={(event) => setForm({ ...form, additionalInstructions: event.target.value })}
              placeholder="Mention call-to-action, avoid specific claims, focus on investors..."
            />
          </Field>

          <Field label="Planned date">
            <input
              type="date"
              className="input"
              value={form.plannedDate}
              onChange={(event) => setForm({ ...form, plannedDate: event.target.value })}
            />
          </Field>

          <button
            type="submit"
            disabled={generate.isPending}
            className="w-full flex items-center justify-center gap-2 bg-brand text-brand-foreground rounded-lg py-2.5 text-sm font-medium hover:brightness-110 disabled:opacity-60"
          >
            {generate.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            Generate
          </button>
        </form>

        <div className="lg:col-span-3 space-y-3">
          <h3 className="font-medium">Validation Queue</h3>
          {isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
          {error && (
            <div className="rounded-xl ring-1 ring-border p-4 text-sm text-muted-foreground">
              Create your CM configuration first from the Configuration page.
            </div>
          )}
          {!isLoading && !error && posts.length === 0 && (
            <div className="rounded-2xl ring-1 ring-border p-8 text-center text-sm text-muted-foreground">
              No posts yet. Generate the first batch on the left.
            </div>
          )}
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              editValue={editing[post.id] ?? post.text}
              onEditValue={(value) => setEditing((current) => ({ ...current, [post.id]: value }))}
              onValidate={() => validate.mutate(post)}
              onEdit={() => edit.mutate(post)}
              onAlternative={() => alternative.mutate(post)}
              onReject={() => reject.mutate(post)}
              busy={
                validate.isPending || edit.isPending || alternative.isPending || reject.isPending
              }
            />
          ))}
        </div>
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
          transition: all 0.15s;
        }
        .input:focus {
          border-color: var(--brand);
          box-shadow: 0 0 0 3px oklch(from var(--brand) l c h / 0.15);
        }
      `}</style>
    </div>
  );
}

function PostCard({
  post,
  editValue,
  onEditValue,
  onValidate,
  onEdit,
  onAlternative,
  onReject,
  busy,
}: {
  post: PostResponse;
  editValue: string;
  onEditValue: (value: string) => void;
  onValidate: () => void;
  onEdit: () => void;
  onAlternative: () => void;
  onReject: () => void;
  busy: boolean;
}) {
  return (
    <div className="bg-surface rounded-xl ring-1 ring-border p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Pill>{label(post.status)}</Pill>
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
              {label(post.network)} / {label(post.contentType)}
            </span>
          </div>
          <p className="text-[10px] text-muted-foreground">
            {post.plannedDate
              ? `Planned ${format(new Date(post.plannedDate), "MMM d, yyyy")}`
              : `Created ${format(new Date(post.createdAt), "MMM d, yyyy")}`}
          </p>
        </div>
        {post.generatedByFallback && (
          <span className="rounded-full bg-[color:var(--warning)]/15 px-2 py-0.5 text-[10px] font-semibold text-[color:var(--warning)]">
            Fallback
          </span>
        )}
      </div>

      <textarea
        className="input min-h-36 resize-y"
        value={editValue}
        onChange={(event) => onEditValue(event.target.value)}
      />

      {(post.hashtags || post.callToAction || post.imageDescription || post.generationNotice) && (
        <div className="space-y-1 text-xs text-muted-foreground">
          {post.hashtags && <p>{post.hashtags}</p>}
          {post.callToAction && <p>CTA: {post.callToAction}</p>}
          {post.imageDescription && <p>Image: {post.imageDescription}</p>}
          {post.generationNotice && <p>{post.generationNotice}</p>}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Action icon={Check} label="Validate" onClick={onValidate} disabled={busy} />
        <Action label="Save edit" onClick={onEdit} disabled={busy} />
        <Action icon={RefreshCw} label="Alternative" onClick={onAlternative} disabled={busy} />
        <Action icon={Trash2} label="Reject" onClick={onReject} disabled={busy} danger />
      </div>
    </div>
  );
}

function Field({
  label: fieldLabel,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
        {fieldLabel}
      </label>
      {children}
    </div>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand/10 text-brand">
      {children}
    </span>
  );
}

function Action({
  icon: Icon,
  label: actionLabel,
  onClick,
  disabled,
  danger,
}: {
  icon?: typeof Check;
  label: string;
  onClick: () => void;
  disabled: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium ring-1 transition disabled:opacity-60 ${
        danger
          ? "text-destructive ring-destructive/20 hover:bg-destructive/10"
          : "ring-border hover:bg-muted"
      }`}
    >
      {Icon && <Icon className="size-3.5" />}
      {actionLabel}
    </button>
  );
}

function usePostMutation(
  mutationFn: (post: PostResponse, userEmail: string) => Promise<unknown>,
  options: { success: string; onSuccess?: (post: PostResponse) => void },
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (post: PostResponse) => mutationFn(post, await getCurrentUserEmail()),
    onSuccess: (_data, post) => {
      options.onSuccess?.(post);
      toast.success(options.success);
      queryClient.invalidateQueries({ queryKey: ["cm-posts"] });
      queryClient.invalidateQueries({ queryKey: ["cm-statistics"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

function label(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
