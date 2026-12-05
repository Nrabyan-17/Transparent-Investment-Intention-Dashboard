const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/+$/, "");

export type ApiMetadata = {
  model_name: string;
  feature_names: string[];
  feature_defaults: Record<string, number>;
  label_names: string[];
};

export type PredictionResult = {
  predicted_label: string;
  predicted_idx: number;
  confidence: number;
  probabilities: Record<string, number>;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  const body: unknown = await response.json();

  if (!response.ok) {
    const detail =
      typeof body === "object" && body !== null && "detail" in body
        ? body.detail
        : body;
    const message =
      typeof detail === "string" ? detail : JSON.stringify(detail);
    throw new Error(message || `Request failed with status ${response.status}`);
  }

  return body as T;
}

export function getMetadata(signal?: AbortSignal): Promise<ApiMetadata> {
  return request<ApiMetadata>("/api/v1/metadata", { signal });
}

export function predict(features: Record<string, number>): Promise<PredictionResult> {
  return request<PredictionResult>("/api/v1/predict", {
    method: "POST",
    body: JSON.stringify({ features }),
  });
}
