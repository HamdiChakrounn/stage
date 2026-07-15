import { supabase } from "@/integrations/supabase/client";

const API_BASE_URL = (
  import.meta.env.VITE_CM_API_URL ?? "http://localhost:8081/api/cm"
).replace(/\/$/, "");

export type Network = "LINKEDIN" | "FACEBOOK" | "INSTAGRAM";
export type Tone = "PROFESSIONAL" | "APPROACHABLE" | "DYNAMIC" | "INSTITUTIONAL";
export type Language = "FRENCH" | "ENGLISH" | "ARABIC" | "MULTILINGUAL";
export type Frequency = "THREE_POSTS_PER_WEEK" | "ONE_POST_PER_DAY" | "TWO_POSTS_PER_DAY";
export type ContentType =
  | "LISTING_PROMO"
  | "EXPERT_ADVICE"
  | "INDUSTRY_NEWS_COMMENTARY"
  | "CLIENT_SUCCESS_STORY"
  | "ENGAGING_CONTENT"
  | "EVENT_PROMO";
export type PostStatus = "GENERATED" | "PENDING_VALIDATION" | "READY_TO_PUBLISH" | "REJECTED";

export type ServiceDescription = {
  name: string;
  description: string;
  monthlyPrice: number;
  currency: string;
  includedNetworks: string[];
  validationFlow: string[];
  contentTypes: string[];
};

export type SubscriptionResponse = {
  id: number;
  userEmail: string;
  status: "PENDING" | "ACTIVE" | "CANCELLED";
  monthlyPrice: number;
  currency: string;
  paypalSubscriptionId?: string;
  paypalApprovalUrl?: string;
  startedAt?: string;
  cancelledAt?: string;
};

export type ConfigurationRequest = {
  userEmail: string;
  targetNetworks: Network[];
  tone: Tone;
  language: Language;
  frequency: Frequency;
  sector: string;
  keywords: string[];
  profileDescription?: string;
};

export type GeneratePostRequest = {
  userEmail: string;
  networks: Network[];
  contentType: ContentType;
  topic?: string;
  additionalInstructions?: string;
  plannedDate?: string;
};

export type PostResponse = {
  id: number;
  network: Network;
  contentType: ContentType;
  status: PostStatus;
  text: string;
  imageDescription?: string;
  hashtags?: string;
  callToAction?: string;
  plannedDate?: string;
  generatedByFallback: boolean;
  generationNotice?: string;
  createdAt: string;
  updatedAt: string;
  validatedAt?: string;
  rejectedAt?: string;
};

export type StatisticsResponse = {
  postsGenerated: number;
  postsValidated: number;
  validationRate: number;
  mostUsedContentType?: ContentType;
  mostUsedNetwork?: Network;
  postsByStatus: Record<string, number>;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.message ?? `API request failed (${response.status})`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function getCurrentUserEmail() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email) {
    throw new Error("Not signed in");
  }
  return data.user.email;
}

export const cmApi = {
  service: () => request<ServiceDescription>("/service"),
  initiateSubscription: (userEmail: string) =>
    request<SubscriptionResponse>("/abonnement", {
      method: "POST",
      body: JSON.stringify({ userEmail }),
    }),
  confirmSubscription: (userEmail: string, paypalSubscriptionId: string) =>
    request<SubscriptionResponse>("/abonnement/confirmer", {
      method: "POST",
      body: JSON.stringify({ userEmail, paypalSubscriptionId }),
    }),
  unsubscribe: (userEmail: string) =>
    request<void>(`/abonnement?userEmail=${encodeURIComponent(userEmail)}`, {
      method: "DELETE",
    }),
  updateConfiguration: (payload: ConfigurationRequest) =>
    request("/configuration", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  generatePosts: (payload: GeneratePostRequest) =>
    request<PostResponse[]>("/generer", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listPosts: (userEmail: string, status?: PostStatus) => {
    const params = new URLSearchParams({ userEmail });
    if (status) params.set("status", status);
    return request<PostResponse[]>(`/posts?${params.toString()}`);
  },
  validatePost: (id: number, userEmail: string) =>
    request<PostResponse>(`/posts/${id}/valider?userEmail=${encodeURIComponent(userEmail)}`, {
      method: "PATCH",
    }),
  editPost: (id: number, userEmail: string, text: string) =>
    request<PostResponse>(`/posts/${id}/modifier`, {
      method: "PATCH",
      body: JSON.stringify({ userEmail, text }),
    }),
  alternative: (id: number, userEmail: string, additionalInstructions?: string) =>
    request<PostResponse>(`/posts/${id}/alternative`, {
      method: "POST",
      body: JSON.stringify({ userEmail, additionalInstructions }),
    }),
  rejectPost: (id: number, userEmail: string) =>
    request<void>(`/posts/${id}?userEmail=${encodeURIComponent(userEmail)}`, {
      method: "DELETE",
    }),
  statistics: (userEmail: string) =>
    request<StatisticsResponse>(`/statistiques?userEmail=${encodeURIComponent(userEmail)}`),
};
