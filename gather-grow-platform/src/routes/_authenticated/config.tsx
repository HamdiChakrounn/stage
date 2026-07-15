import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import {
  cmApi,
  getCurrentUserEmail,
  type Frequency,
  type Language,
  type Network,
  type Tone,
} from "@/integrations/cm-api/client";

export const Route = createFileRoute("/_authenticated/config")({
  component: ConfigPage,
});

const networks: Network[] = ["LINKEDIN", "FACEBOOK", "INSTAGRAM"];
const tones: Tone[] = ["PROFESSIONAL", "APPROACHABLE", "DYNAMIC", "INSTITUTIONAL"];
const languages: Language[] = ["FRENCH", "ENGLISH", "ARABIC", "MULTILINGUAL"];
const frequencies: Frequency[] = [
  "THREE_POSTS_PER_WEEK",
  "ONE_POST_PER_DAY",
  "TWO_POSTS_PER_DAY",
];

function ConfigPage() {
  const [form, setForm] = useState({
    targetNetworks: ["LINKEDIN", "FACEBOOK"] as Network[],
    tone: "PROFESSIONAL" as Tone,
    language: "FRENCH" as Language,
    frequency: "THREE_POSTS_PER_WEEK" as Frequency,
    sector: "",
    keywords: "",
    profileDescription: "",
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!form.sector.trim()) throw new Error("Sector is required");
      if (form.targetNetworks.length === 0) throw new Error("Select at least one network");
      const userEmail = await getCurrentUserEmail();
      return cmApi.updateConfiguration({
        userEmail,
        targetNetworks: form.targetNetworks,
        tone: form.tone,
        language: form.language,
        frequency: form.frequency,
        sector: form.sector.trim(),
        keywords: form.keywords
          .split(",")
          .map((keyword) => keyword.trim())
          .filter(Boolean),
        profileDescription: form.profileDescription.trim(),
      });
    },
    onSuccess: () => toast.success("CM configuration saved"),
    onError: (error: Error) => toast.error(error.message),
  });

  function toggleNetwork(network: Network) {
    setForm((current) => ({
      ...current,
      targetNetworks: current.targetNetworks.includes(network)
        ? current.targetNetworks.filter((item) => item !== network)
        : [...current.targetNetworks, network],
    }));
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          Activation
        </p>
        <h1 className="mt-2 font-serif text-4xl font-medium">CM Configuration</h1>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
        className="space-y-6"
      >
        <Section title="Content Strategy">
          <Field label="Target networks">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {networks.map((network) => (
                <button
                  key={network}
                  type="button"
                  onClick={() => toggleNetwork(network)}
                  className={`rounded-lg px-3 py-2 text-sm ring-1 transition ${
                    form.targetNetworks.includes(network)
                      ? "bg-brand text-brand-foreground ring-brand"
                      : "bg-muted ring-border hover:bg-muted/70"
                  }`}
                >
                  {label(network)}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Tone">
              <Select
                value={form.tone}
                options={tones}
                onChange={(tone) => setForm({ ...form, tone: tone as Tone })}
              />
            </Field>
            <Field label="Language">
              <Select
                value={form.language}
                options={languages}
                onChange={(language) => setForm({ ...form, language: language as Language })}
              />
            </Field>
            <Field label="Frequency">
              <Select
                value={form.frequency}
                options={frequencies}
                onChange={(frequency) => setForm({ ...form, frequency: frequency as Frequency })}
              />
            </Field>
          </div>
        </Section>

        <Section title="Profile Context">
          <Field label="Sector">
            <input
              className="input"
              value={form.sector}
              onChange={(event) => setForm({ ...form, sector: event.target.value })}
              placeholder="Real estate investment, consulting, finance..."
            />
          </Field>
          <Field label="Keywords">
            <input
              className="input"
              value={form.keywords}
              onChange={(event) => setForm({ ...form, keywords: event.target.value })}
              placeholder="Tunisia, investment, B2B, diaspora"
            />
          </Field>
          <Field label="Company / Expert Description">
            <textarea
              rows={6}
              className="input resize-none"
              value={form.profileDescription}
              onChange={(event) => setForm({ ...form, profileDescription: event.target.value })}
              placeholder="Describe the company, audience, expertise, offer, and communication priorities."
            />
          </Field>
        </Section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={save.isPending}
            className="inline-flex items-center gap-2 bg-brand text-brand-foreground rounded-lg px-5 py-2.5 text-sm font-medium hover:brightness-110 disabled:opacity-60"
          >
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save configuration
          </button>
        </div>
      </form>

      <style>{`
        .input { width: 100%; padding: 0.5rem 0.75rem; background: var(--muted); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.875rem; outline: none; }
        .input:focus { border-color: var(--brand); box-shadow: 0 0 0 3px oklch(from var(--brand) l c h / 0.15); }
      `}</style>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-surface rounded-2xl ring-1 ring-border p-6 space-y-5">
      <h3 className="font-medium">{title}</h3>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
        {label}
      </label>
      {children}
    </div>
  );
}

function Select({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <select className="input" value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option} value={option}>
          {label(option)}
        </option>
      ))}
    </select>
  );
}

function label(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
