const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8001"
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

export type ShapFeature = {
  feature: string;
  value: number;
  shap_value: number;
  direction: string;
};

export type ShapExplanation = {
  predicted_label: string;
  expected_value: number;
  top_features: ShapFeature[];
};

export type KbsRule = {
  rule_id: string;
  category: string;
  finding: string;
  implication: string;
  reference: string;
};

export type KbsExplanation = {
  total_rules: number;
  triggered_count: number;
  rules: KbsRule[];
  by_category: Record<string, KbsRule[]>;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new Error(
      `FastAPI tidak dapat diakses di ${API_BASE_URL}. Jalankan backend dengan "uvicorn backend.main:app --reload --port 8001" dari root proyek. Jika server sudah aktif, periksa port 8001 dan konfigurasi CORS untuk origin frontend.`,
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new Error(
      `API ${API_BASE_URL}${path} returned HTTP ${response.status} with a non-JSON response. Check that the FastAPI server is running on the configured address.`,
    );
  }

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

export function explainShap(
  features: Record<string, number>,
): Promise<ShapExplanation> {
  return request<ShapExplanation>("/api/v1/explanations/shap", {
    method: "POST",
    body: JSON.stringify({ features }),
  });
}

export function explainKbs(
  features: Record<string, number>,
): Promise<KbsExplanation> {
  return request<KbsExplanation>("/api/v1/explanations/kbs", {
    method: "POST",
    body: JSON.stringify({ features }),
  });
}
