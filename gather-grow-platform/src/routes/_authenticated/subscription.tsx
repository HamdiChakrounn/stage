import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { cmApi, getCurrentUserEmail, type SubscriptionResponse } from "@/integrations/cm-api/client";

export const Route = createFileRoute("/_authenticated/subscription")({
  component: SubscriptionPage,
});

function SubscriptionPage() {
  const { data: service } = useQuery({
    queryKey: ["cm-service"],
    queryFn: cmApi.service,
  });

  const subscribe = useMutation({
    mutationFn: async () => {
      const userEmail = await getCurrentUserEmail();
      const pending = await cmApi.initiateSubscription(userEmail);
      return cmApi.confirmSubscription(userEmail, `local-dev-${pending.id}`);
    },
    onSuccess: () => toast.success("Subscription activated"),
    onError: (error: Error) => toast.error(error.message),
  });

  const subscription = subscribe.data as SubscriptionResponse | undefined;

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          Billing
        </p>
        <h1 className="mt-2 font-serif text-4xl font-medium">Subscription</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-surface rounded-2xl ring-1 ring-border p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Current offer</p>
              <h2 className="mt-2 font-serif text-3xl">{service?.name ?? "Community Manager Virtuel IA"}</h2>
              <p className="mt-2 text-sm text-muted-foreground max-w-2xl">
                {service?.description ??
                  "AI-assisted content generation for LinkedIn, Facebook and Instagram with human validation before publishing."}
              </p>
            </div>
            <ShieldCheck className="size-6 text-brand shrink-0" />
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(service?.includedNetworks ?? ["LINKEDIN", "FACEBOOK", "INSTAGRAM"]).map((network) => (
              <div key={network} className="rounded-lg bg-muted p-3 text-sm font-medium">
                {label(network)}
              </div>
            ))}
          </div>

          <div className="mt-6 space-y-2">
            {(service?.contentTypes ?? []).slice(0, 6).map((type) => (
              <div key={type} className="flex items-center gap-2 text-sm">
                <Check className="size-4 text-brand" />
                <span>{label(type)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-foreground text-background rounded-2xl p-6 flex flex-col">
          <p className="text-xs uppercase tracking-widest text-background/60">Monthly plan</p>
          <p className="mt-3 font-serif text-5xl">
            {service?.monthlyPrice ?? 99}
            <span className="ml-1 text-base font-sans text-background/60">
              {service?.currency ?? "EUR"}/mo
            </span>
          </p>
          <p className="mt-3 text-sm text-background/70">
            PayPal subscription flow placeholder. Publishing always remains manual after validation.
          </p>
          {subscription && (
            <div className="mt-5 rounded-lg bg-background/10 p-3 text-sm">
              Status: <span className="font-semibold">{subscription.status}</span>
            </div>
          )}
          <button
            onClick={() => subscribe.mutate()}
            disabled={subscribe.isPending || subscription?.status === "ACTIVE"}
            className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg bg-brand text-brand-foreground py-2.5 text-sm font-medium hover:brightness-110 disabled:opacity-60"
          >
            {subscribe.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CreditCard className="size-4" />
            )}
            {subscription?.status === "ACTIVE" ? "Active" : "Activate subscription"}
          </button>
        </div>
      </div>
    </div>
  );
}

function label(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
