"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  explainKbs,
  explainShap,
  getMetadata,
  predict,
  type ApiMetadata,
  type KbsExplanation,
  type PredictionResult,
  type ShapExplanation,
} from "@/lib/api";

type QuickInputs = {
  investmentCapacity: number;
  total_invested: number;
  avg_days_between_transactions: number;
  total_sold: number;
  avg_transaction_value: number;
  unique_stocks_traded: number;
};

const initialInputs: QuickInputs = {
  investmentCapacity: 1,
  total_invested: 5000,
  avg_days_between_transactions: 30,
  total_sold: 3000,
  avg_transaction_value: 1000,
  unique_stocks_traded: 3,
};

const riskStyles: Record<string, { text: string; surface: string; bar: string }> = {
  Conservative: {
    text: "text-sky-700",
    surface: "border-sky-100 border-l-sky-600 bg-sky-50",
    bar: "bg-sky-600",
  },
  Income: {
    text: "text-emerald-700",
    surface: "border-emerald-100 border-l-emerald-600 bg-emerald-50",
    bar: "bg-emerald-600",
  },
  Balanced: {
    text: "text-amber-700",
    surface: "border-amber-100 border-l-amber-500 bg-amber-50",
    bar: "bg-amber-500",
  },
  Aggressive: {
    text: "text-rose-700",
    surface: "border-rose-100 border-l-rose-600 bg-rose-50",
    bar: "bg-rose-600",
  },
};

const fieldClass =
  "h-[38px] w-full rounded-md border border-[#dce5ea] bg-white px-2.5 text-[11px] text-[#263d4f] outline-none transition focus:border-[#559c99] focus:ring-[3px] focus:ring-[#559c99]/10";

function defaultValue(
  defaults: Record<string, number>,
  key: keyof QuickInputs,
  fallback: number,
): number {
  const value = defaults[key];
  return Number.isFinite(value) ? value : fallback;
}

function roundForInput(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function buildFeatures(
  defaults: Record<string, number>,
  inputs: QuickInputs,
): Record<string, number> {
  return {
    ...defaults,
    ...inputs,
    log_avg_value: Math.log1p(inputs.avg_transaction_value),
    sell_to_buy_value_ratio:
      inputs.total_sold / Math.max(inputs.total_invested, 1),
  };
}

function formatPercent(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 4,
  }).format(value);
}

export default function Home() {
  const [metadata, setMetadata] = useState<ApiMetadata | null>(null);
  const [apiState, setApiState] = useState<"checking" | "ready" | "offline">(
    "checking",
  );
  const [inputs, setInputs] = useState(initialInputs);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [metadataAttempt, setMetadataAttempt] = useState(0);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [shapResult, setShapResult] = useState<ShapExplanation | null>(null);
  const [shapError, setShapError] = useState("");
  const [isShapLoading, setIsShapLoading] = useState(false);
  const [kbsResult, setKbsResult] = useState<KbsExplanation | null>(null);
  const [kbsError, setKbsError] = useState("");
  const [isKbsLoading, setIsKbsLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getMetadata(controller.signal)
      .then((response) => {
        setMetadata(response);
        const defaults = response.feature_defaults;
        setInputs({
          investmentCapacity: Math.round(
            defaultValue(defaults, "investmentCapacity", 1),
          ),
          total_invested: roundForInput(
            defaultValue(defaults, "total_invested", 5000),
          ),
          avg_days_between_transactions: roundForInput(
            defaultValue(defaults, "avg_days_between_transactions", 30),
          ),
          total_sold: roundForInput(defaultValue(defaults, "total_sold", 3000)),
          avg_transaction_value: roundForInput(
            defaultValue(defaults, "avg_transaction_value", 1000),
          ),
          unique_stocks_traded: Math.round(
            defaultValue(defaults, "unique_stocks_traded", 3),
          ),
        });
        setApiState("ready");
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setApiState("offline");
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Gagal menghubungi backend FastAPI.",
        );
      });

    return () => controller.abort();
  }, [metadataAttempt]);

  function retryMetadata() {
    setError("");
    setApiState("checking");
    setMetadataAttempt((attempt) => attempt + 1);
  }

  function updateInput(key: keyof QuickInputs, value: number) {
    setInputs((current) => ({ ...current, [key]: value }));
    setShapResult(null);
    setShapError("");
    setKbsResult(null);
    setKbsError("");
  }

  async function handleShapRequest() {
    if (!metadata) {
      setShapError("Model belum siap. Tunggu API terhubung, lalu coba lagi.");
      return;
    }

    setIsShapLoading(true);
    setShapError("");

    try {
      setShapResult(await explainShap(buildFeatures(metadata.feature_defaults, inputs)));
    } catch (requestError: unknown) {
      setShapError(
        requestError instanceof Error
          ? requestError.message
          : "Analisis SHAP gagal. Periksa koneksi backend lalu coba lagi.",
      );
    } finally {
      setIsShapLoading(false);
    }
  }

  async function handleKbsRequest() {
    if (!metadata) {
      setKbsError("Model belum siap. Tunggu API terhubung, lalu coba lagi.");
      return;
    }

    setIsKbsLoading(true);
    setKbsError("");

    try {
      setKbsResult(await explainKbs(buildFeatures(metadata.feature_defaults, inputs)));
    } catch (requestError: unknown) {
      setKbsError(
        requestError instanceof Error
          ? requestError.message
          : "Analisis KBS gagal. Periksa koneksi backend lalu coba lagi.",
      );
    } finally {
      setIsKbsLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!metadata) return;

    setIsSubmitting(true);
    setError("");

    const features = buildFeatures(metadata.feature_defaults, inputs);

    try {
      setResult(await predict(features));
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Prediksi gagal. Periksa koneksi backend lalu coba lagi.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const statusLabel = {
    checking: "Menghubungkan API",
    ready: "API terhubung",
    offline: "API tidak tersedia",
  }[apiState];
  const statusColor = {
    checking: "bg-amber-400",
    ready: "bg-emerald-400",
    offline: "bg-rose-400",
  }[apiState];
  const activeRisk = result
    ? (riskStyles[result.predicted_label] ?? riskStyles.Conservative)
    : null;

  return (
    <div className="min-h-screen bg-[#f3f6f9] text-[#263d4f]">
      <aside
        id="primary-sidebar"
        className={`fixed inset-y-0 left-0 z-10 flex w-[244px] flex-col bg-[#14283b] px-[17px] pt-[26px] pb-[18px] text-slate-100 transition-transform duration-200 max-[1050px]:w-[215px] max-[820px]:static max-[820px]:min-h-0 max-[820px]:w-full max-[820px]:flex-row max-[820px]:items-center max-[820px]:justify-between max-[820px]:px-[19px] max-[820px]:py-[13px] max-[820px]:translate-x-0 max-[560px]:items-start max-[560px]:gap-3 max-[560px]:flex-col max-[560px]:px-[15px] max-[560px]:pt-[13px] max-[560px]:pb-[9px] ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center gap-[11px] px-2">
          <div className="grid size-[38px] place-items-center rounded-[11px] border border-[#51738a] bg-[#203b50] text-[13px] font-bold text-[#a8e1de] max-[560px]:size-[33px]">
            TI
          </div>
          <div>
            <strong className="block text-[13px] font-semibold text-slate-50">
              Transparent
            </strong>
            <span className="mt-1 block text-[10px] text-[#91a7b8]">
              Investment Intelligence
            </span>
          </div>
        </div>

        <p className="mt-[55px] mb-3 px-2.5 text-[9px] font-bold tracking-[1.4px] text-[#7790a3] max-[820px]:hidden">
          WORKSPACE
        </p>
        <nav
          className="grid gap-[5px] max-[820px]:flex max-[820px]:gap-[3px] max-[560px]:w-full"
          aria-label="Navigasi utama"
        >
          <a
            className="flex min-h-[42px] items-center gap-2.5 rounded-lg bg-[#24465a] px-[11px] text-[11px] text-[#e9fcfa] max-[820px]:min-h-[35px] max-[820px]:px-[9px] max-[820px]:text-[10px] max-[560px]:min-h-[35px] max-[560px]:flex-1 max-[560px]:justify-center max-[560px]:px-[5px] max-[560px]:text-[9px]"
            href="#prediction"
          >
            <span className="text-base text-[#94c9c7]" aria-hidden="true">
              ↗
            </span>
            Prediksi
          </a>
          <a
            className="flex min-h-[42px] items-center gap-2.5 rounded-lg px-[11px] text-[11px] text-[#8498a8] transition-colors hover:bg-[#24465a] hover:text-[#e9fcfa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#94c9c7] max-[820px]:min-h-[35px] max-[820px]:px-[9px] max-[820px]:text-[10px] max-[560px]:min-h-[35px] max-[560px]:flex-1 max-[560px]:justify-center max-[560px]:px-[5px] max-[560px]:text-[9px]"
            href="#shap-explanation"
            onClick={() => void handleShapRequest()}
          >
            Penjelasan SHAP
          </a>
          <a
            className="flex min-h-[42px] items-center gap-2.5 rounded-lg px-[11px] text-[11px] text-[#8498a8] transition-colors hover:bg-[#24465a] hover:text-[#e9fcfa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#94c9c7] max-[820px]:min-h-[35px] max-[820px]:px-[9px] max-[820px]:text-[10px] max-[560px]:min-h-[35px] max-[560px]:flex-1 max-[560px]:justify-center max-[560px]:px-[5px] max-[560px]:text-[9px]"
            href="#kbs-rules"
            onClick={() => void handleKbsRequest()}
          >
            Aturan KBS
          </a>
        </nav>

        <div className="mt-auto flex items-center gap-2.5 border-t border-[#2a4052] px-2.5 pt-3.5 pb-1 max-[820px]:hidden">
          <span className={`size-[7px] rounded-full ${statusColor}`} />
          <div>
            <strong className="block text-[10px] font-medium text-[#c6d7e2]">
              {statusLabel}
            </strong>
            <span className="mt-1 block text-[9px] text-[#8299aa]">
              FastAPI · localhost:8001
            </span>
          </div>
        </div>
      </aside>

      <main
        className={`${isSidebarOpen ? "ml-[244px] max-[1050px]:ml-[215px]" : "ml-0"} relative min-h-screen max-w-[1540px] px-[clamp(23px,4vw,64px)] pt-0 pb-6 max-[1050px]:px-6 max-[820px]:ml-0 max-[820px]:px-[21px] max-[820px]:pt-[31px] max-[560px]:px-[13px] max-[560px]:pt-6 transition-[margin] duration-200`}
        id="prediction"
      >
        <nav
          aria-label="Navigasi dashboard"
          className="-ml-[clamp(23px,4vw,64px)] flex h-12 items-center pl-2 max-[1050px]:-ml-6 max-[820px]:-ml-[21px] max-[560px]:-ml-[13px] max-[820px]:hidden"
        >
          <button
            aria-label={isSidebarOpen ? "Sembunyikan sidebar" : "Tampilkan sidebar"}
            aria-expanded={isSidebarOpen}
            aria-controls="primary-sidebar"
            className="grid size-9 place-items-center rounded-md border border-[#dce5ea] bg-white text-[#405565] shadow-sm transition-colors hover:bg-[#f3f6f9]"
            type="button"
            onClick={() => setIsSidebarOpen((open) => !open)}
          >
            <svg
              aria-hidden="true"
              className="size-[18px]"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.8"
              viewBox="0 0 24 24"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </nav>
        <header className="mb-7 flex items-end justify-between gap-[22px] max-[560px]:mb-[19px] max-[560px]:items-start max-[560px]:flex-col">
          <div>
            <p className="text-[9px] font-bold tracking-[1.3px] text-[#778a9a]">
              DECISION SUPPORT SYSTEM / FASE 1
            </p>
            <h1 className="mt-2.5 mb-[7px] text-[clamp(27px,3vw,36px)] leading-[1.12] font-semibold tracking-[-1.2px] text-[#172f42]">
              Investment intention
            </h1>
            <p className="text-xs text-[#738392]">
              Prediksi profil risiko investor dengan proses yang transparan.
            </p>
          </div>
          <div className="flex min-w-[174px] items-center gap-[11px] rounded-[9px] border border-[#e1e8ed] bg-white px-3.5 py-[11px] max-[560px]:min-w-0">
            <span
              className={`size-[7px] rounded-full ${apiState === "ready" ? "bg-emerald-400 shadow-[0_0_0_3px_rgba(102,194,174,0.13)]" : statusColor}`}
            />
            <div>
              <span className="block text-[8px] font-bold tracking-[0.9px] text-[#8593a0]">
                MODEL AKTIF
              </span>
              <strong className="mt-1 block text-[11px] font-semibold text-[#294355]">
                {metadata?.model_name ?? "Memuat model..."}
              </strong>
            </div>
          </div>
        </header>

        {apiState === "offline" && (
          <div
            className="mb-4 grid gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-[15px] py-3 text-[11px] text-rose-800"
            role="alert"
          >
            <strong>Backend belum terhubung</strong>
            <span className="break-all text-[10px] text-rose-900">{error}</span>
            <code className="mt-1 text-[10px]">
              uvicorn backend.main:app --reload --port 8001
            </code>
            <span className="text-[10px]">
              Jalankan dari root proyek setelah mengaktifkan virtual environment
              Python, lalu coba sambungkan kembali.
            </span>
            <button
              className="mt-1 w-fit rounded-md border border-rose-300 bg-white px-3 py-1.5 text-[10px] font-semibold text-rose-800 hover:bg-rose-100"
              type="button"
              onClick={retryMetadata}
            >
              Coba sambungkan lagi
            </button>
          </div>
        )}

        <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(290px,0.8fr)] items-stretch gap-4 max-[1050px]:grid-cols-[minmax(0,1.1fr)_minmax(260px,0.9fr)] max-[820px]:grid-cols-1">
          <section className="min-w-0 rounded-xl border border-[#e5ebef] bg-white px-[23px] pt-[23px] pb-[19px] shadow-[0_3px_12px_rgba(31,56,74,0.03)] max-[1050px]:px-[18px] max-[1050px]:pt-5 max-[560px]:px-[14px] max-[560px]:pt-[17px]">
            <div className="flex items-center justify-between gap-3.5">
              <div>
                <p className="text-[9px] font-bold tracking-[1.3px] text-[#778a9a]">
                  INPUT INVESTOR
                </p>
                <h2 className="mt-[7px] text-lg font-semibold tracking-[-0.3px] text-[#1c3447]">
                  Profil transaksi
                </h2>
              </div>
              <span className="rounded border border-[#dfece9] bg-[#f2f8f6] px-2 py-1.5 text-[8px] font-bold tracking-[0.7px] text-[#558c84]">
                QUICK MODE
              </span>
            </div>
            <p className="mt-[11px] mb-[22px] max-w-[490px] text-[11px] leading-[1.7] text-[#7a8b98]">
              Isi enam indikator utama. Fitur lainnya menggunakan median data
              training, seperti Quick Mode pada dashboard Streamlit.
            </p>

            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-2 gap-x-4 gap-y-[18px] max-[560px]:grid-cols-1 max-[560px]:gap-y-[15px]">
                <label className="grid min-w-0 gap-[7px]">
                  <span className="text-[10px] font-semibold text-[#405565]">
                    Total investasi
                  </span>
                  <div className="flex h-[38px] items-center rounded-md border border-[#dce5ea] bg-white focus-within:border-[#559c99] focus-within:ring-[3px] focus-within:ring-[#559c99]/10">
                    <span className="flex-none pr-0 pl-[9px] text-[10px] text-[#8294a0]">
                      €
                    </span>
                    <input
                      className="h-9 w-full min-w-0 border-0 bg-transparent px-2.5 text-[11px] text-[#263d4f] outline-none"
                      type="number"
                      min="0"
                      step="any"
                      value={inputs.total_invested}
                      onChange={(event) =>
                        updateInput(
                          "total_invested",
                          event.currentTarget.valueAsNumber || 0,
                        )
                      }
                      required
                    />
                  </div>
                  <small className="text-[9px] text-[#98a5af]">
                    Akumulasi nilai pembelian
                  </small>
                </label>

                <label className="grid min-w-0 gap-[7px]">
                  <span className="text-[10px] font-semibold text-[#405565]">
                    Kapasitas investasi
                  </span>
                  <select
                    className={fieldClass}
                    value={inputs.investmentCapacity}
                    onChange={(event) =>
                      updateInput("investmentCapacity", Number(event.target.value))
                    }
                  >
                    <option value={0}>&lt; €30K</option>
                    <option value={1}>€30K – €80K</option>
                    <option value={2}>€80K – €300K</option>
                    <option value={3}>&gt; €300K</option>
                  </select>
                  <small className="text-[9px] text-[#98a5af]">
                    Kategori kapasitas modal
                  </small>
                </label>

                <label className="grid min-w-0 gap-[7px]">
                  <span className="text-[10px] font-semibold text-[#405565]">
                    Rata-rata jeda transaksi
                  </span>
                  <div className="flex h-[38px] items-center rounded-md border border-[#dce5ea] bg-white focus-within:border-[#559c99] focus-within:ring-[3px] focus-within:ring-[#559c99]/10">
                    <input
                      className="h-9 w-full min-w-0 border-0 bg-transparent px-2.5 text-[11px] text-[#263d4f] outline-none"
                      type="number"
                      min="0"
                      step="any"
                      value={inputs.avg_days_between_transactions}
                      onChange={(event) =>
                        updateInput(
                          "avg_days_between_transactions",
                          event.currentTarget.valueAsNumber || 0,
                        )
                      }
                      required
                    />
                    <span className="flex-none pr-[9px] pl-0 text-[10px] text-[#8294a0]">
                      hari
                    </span>
                  </div>
                  <small className="text-[9px] text-[#98a5af]">
                    Rata-rata hari antar transaksi
                  </small>
                </label>

                <label className="grid min-w-0 gap-[7px]">
                  <span className="text-[10px] font-semibold text-[#405565]">
                    Total nilai penjualan
                  </span>
                  <div className="flex h-[38px] items-center rounded-md border border-[#dce5ea] bg-white focus-within:border-[#559c99] focus-within:ring-[3px] focus-within:ring-[#559c99]/10">
                    <span className="flex-none pr-0 pl-[9px] text-[10px] text-[#8294a0]">
                      €
                    </span>
                    <input
                      className="h-9 w-full min-w-0 border-0 bg-transparent px-2.5 text-[11px] text-[#263d4f] outline-none"
                      type="number"
                      min="0"
                      step="any"
                      value={inputs.total_sold}
                      onChange={(event) =>
                        updateInput("total_sold", event.currentTarget.valueAsNumber || 0)
                      }
                      required
                    />
                  </div>
                  <small className="text-[9px] text-[#98a5af]">
                    Akumulasi nilai penjualan
                  </small>
                </label>

                <label className="grid min-w-0 gap-[7px]">
                  <span className="text-[10px] font-semibold text-[#405565]">
                    Nilai transaksi rata-rata
                  </span>
                  <div className="flex h-[38px] items-center rounded-md border border-[#dce5ea] bg-white focus-within:border-[#559c99] focus-within:ring-[3px] focus-within:ring-[#559c99]/10">
                    <span className="flex-none pr-0 pl-[9px] text-[10px] text-[#8294a0]">
                      €
                    </span>
                    <input
                      className="h-9 w-full min-w-0 border-0 bg-transparent px-2.5 text-[11px] text-[#263d4f] outline-none"
                      type="number"
                      min="0"
                      step="any"
                      value={inputs.avg_transaction_value}
                      onChange={(event) =>
                        updateInput(
                          "avg_transaction_value",
                          event.currentTarget.valueAsNumber || 0,
                        )
                      }
                      required
                    />
                  </div>
                  <small className="text-[9px] text-[#98a5af]">
                    Fitur log dihitung otomatis
                  </small>
                </label>

                <label className="grid min-w-0 gap-[7px]">
                  <span className="text-[10px] font-semibold text-[#405565]">
                    Saham unik yang diperdagangkan
                  </span>
                  <input
                    className={fieldClass}
                    type="number"
                    min="1"
                    step="1"
                    value={inputs.unique_stocks_traded}
                    onChange={(event) =>
                      updateInput(
                        "unique_stocks_traded",
                        Math.max(1, event.currentTarget.valueAsNumber || 1),
                      )
                    }
                    required
                  />
                  <small className="text-[9px] text-[#98a5af]">
                    Jumlah saham berbeda
                  </small>
                </label>
              </div>

              <div className="mt-[23px] flex items-center justify-between gap-3 border-t border-[#edf1f3] pt-[15px] max-[560px]:items-start max-[560px]:flex-col">
                <span className="text-[9px] text-[#91a0aa]">
                  33 fitur model · sisanya memakai nilai median
                </span>
                <button
                  className="inline-flex min-h-[38px] items-center justify-center gap-[13px] rounded-md bg-[#235d66] px-3.5 text-[10px] font-semibold text-white transition hover:bg-[#194d56] disabled:cursor-not-allowed disabled:opacity-55 max-[560px]:w-full"
                  type="submit"
                  disabled={!metadata || isSubmitting}
                >
                  {isSubmitting ? "Memproses..." : "Jalankan prediksi"}
                  <span aria-hidden="true" className="text-[15px]">
                    →
                  </span>
                </button>
              </div>
            </form>
          </section>

          <section
            className="flex min-w-0 flex-col rounded-xl border border-[#e5ebef] bg-white px-[23px] pt-[23px] pb-[19px] shadow-[0_3px_12px_rgba(31,56,74,0.03)] max-[1050px]:px-[18px] max-[1050px]:pt-5 max-[560px]:px-[14px] max-[560px]:pt-[17px]"
            aria-live="polite"
          >
            {result && activeRisk ? (
              <>
                <div className="flex items-center justify-between gap-3.5">
                  <div>
                    <p className="text-[9px] font-bold tracking-[1.3px] text-[#778a9a]">
                      HASIL MODEL
                    </p>
                    <h2 className="mt-[7px] text-lg font-semibold text-[#1c3447]">
                      Profil terprediksi
                    </h2>
                  </div>
                  <span className="grid size-7 place-items-center rounded-full bg-emerald-50 text-[13px] text-emerald-700">
                    ✓
                  </span>
                </div>
                <div
                  className={`mt-6 flex flex-col rounded-md border border-l-[3px] px-[17px] py-4 ${activeRisk.surface}`}
                >
                  <span className="text-[8px] font-bold tracking-[1px] text-[#7e8d98]">
                    INVESTMENT INTENTION
                  </span>
                  <strong className={`mt-2 text-[25px] font-bold ${activeRisk.text}`}>
                    {result.predicted_label}
                  </strong>
                  <p className="mt-[7px] text-[10px] text-[#72838f]">
                    Keyakinan model{" "}
                    <b className="text-[#334d5e]">
                      {formatPercent(result.confidence)}
                    </b>
                  </p>
                </div>
                <div className="mt-[21px] mb-[13px] flex items-center justify-between">
                  <h3 className="text-[10px] font-semibold text-[#405565]">
                    Distribusi probabilitas
                  </h3>
                  <span className="text-[9px] text-[#96a2ab]">Semua profil</span>
                </div>
                <div className="grid gap-3.5">
                  {Object.entries(result.probabilities)
                    .sort(([, left], [, right]) => right - left)
                    .map(([label, probability]) => {
                      const style = riskStyles[label] ?? riskStyles.Conservative;
                      return (
                        <div key={label}>
                          <div className="mb-1.5 flex justify-between text-[9px] text-[#566a79]">
                            <span>{label}</span>
                            <strong className="font-semibold text-[#354d5d]">
                              {formatPercent(probability)}
                            </strong>
                          </div>
                          <div className="h-[5px] overflow-hidden rounded-full bg-[#edf1f3]">
                            <div
                              className={`h-full rounded-full transition-[width] duration-300 ${style.bar}`}
                              style={{ width: `${probability * 100}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
                <p className="mt-auto pt-[18px] text-[9px] leading-relaxed text-[#91a0aa]">
                  Prediksi ini merupakan dukungan keputusan, bukan nasihat
                  investasi. Tinjau profil sebelum mengambil keputusan.
                </p>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-start justify-center py-3.5">
                <div className="mb-[23px] grid size-10 place-items-center rounded-[11px] border border-[#dcebe8] bg-[#f1f8f6] text-xl text-[#579992]">
                  ✳
                </div>
                <p className="text-[9px] font-bold tracking-[1.3px] text-[#778a9a]">
                  HASIL PREDIKSI
                </p>
                <h2 className="mt-[7px] text-lg font-semibold text-[#1c3447]">
                  Siap menganalisis
                </h2>
                <p className="mt-[11px] max-w-[300px] text-[11px] leading-[1.75] text-[#84939e]">
                  Lengkapi indikator investor lalu jalankan prediksi. Hasil dan
                  distribusi probabilitas akan tampil di sini.
                </p>
                <div className="mt-6 flex items-center gap-2 text-[8px] text-[#82929d]">
                  <span className="text-[9px] font-bold text-[#579992]">01</span>
                  Prediksi transparan
                  <i className="h-px w-3.5 bg-[#d5dfe3]" />
                  <span className="text-[9px] font-bold text-[#579992]">02</span>
                  Penjelasan menyusul
                </div>
              </div>
            )}
          </section>
        </div>

        <section
          className="mt-5 scroll-mt-5 rounded-xl border border-[#e5ebef] bg-white px-[23px] py-[21px] shadow-[0_3px_12px_rgba(31,56,74,0.03)] max-[560px]:px-[14px]"
          id="shap-explanation"
          aria-labelledby="shap-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[9px] font-bold tracking-[1.3px] text-[#778a9a]">
                STATISTICAL EXPLANATION
              </p>
              <h2
                className="mt-[7px] text-lg font-semibold text-[#1c3447]"
                id="shap-heading"
              >
                Penjelasan SHAP
              </h2>
              <p className="mt-2 text-[11px] leading-[1.7] text-[#7a8b98]">
                Lihat fitur yang paling mendorong atau menurunkan skor model
                untuk profil transaksi saat ini.
              </p>
            </div>
            <button
              className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-md bg-[#235d66] px-3.5 text-[10px] font-semibold text-white transition hover:bg-[#194d56] disabled:cursor-not-allowed disabled:opacity-55"
              type="button"
              onClick={() => void handleShapRequest()}
              disabled={!metadata || isShapLoading}
            >
              {isShapLoading ? "Menganalisis..." : "Jalankan analisis SHAP"}
            </button>
          </div>

          {shapError && (
            <p
              className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-800"
              role="alert"
            >
              {shapError}
            </p>
          )}

          {isShapLoading ? (
            <p className="mt-5 text-[11px] text-[#738392]" role="status">
              Menghitung kontribusi fitur...
            </p>
          ) : shapResult ? (
            <div className="mt-5">
              <p className="mb-1 text-[11px] text-[#405565]">
                Prediksi model:{" "}
                <strong className="font-semibold text-[#1c3447]">
                  {shapResult.predicted_label}
                </strong>
              </p>
              <p className="mb-5 text-[10px] text-[#84939e]">
                Nilai dasar model: {formatNumber(shapResult.expected_value)}.
                Kontribusi positif menaikkan skor kelas terprediksi; kontribusi
                negatif menurunkannya.
              </p>
              <div className="grid gap-4">
                {shapResult.top_features.map((feature) => {
                  const maxContribution = Math.max(
                    ...shapResult.top_features.map((item) =>
                      Math.abs(item.shap_value),
                    ),
                    0.000001,
                  );
                  const contribution = Math.abs(feature.shap_value);
                  const isPositive = feature.shap_value >= 0;
                  return (
                    <div key={feature.feature}>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px]">
                        <strong className="font-semibold text-[#405565]">
                          {feature.feature.replaceAll("_", " ")}
                        </strong>
                        <span className="text-[#738392]">
                          Nilai {formatNumber(feature.value)} · kontribusi{" "}
                          {feature.shap_value > 0 ? "+" : ""}
                          {formatNumber(feature.shap_value)}
                        </span>
                      </div>
                      <div className="h-[6px] overflow-hidden rounded-full bg-[#edf1f3]">
                        <div
                          className={`h-full rounded-full ${isPositive ? "bg-emerald-500" : "bg-rose-500"}`}
                          style={{
                            width: `${(contribution / maxContribution) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : !shapError ? (
            <p className="mt-5 text-[10px] text-[#84939e]">
              Pilih menu Penjelasan SHAP atau jalankan analisis untuk melihat
              kontribusi hingga 10 fitur teratas.
            </p>
          ) : null}
        </section>

        <section
          className="mt-5 scroll-mt-5 rounded-xl border border-[#e5ebef] bg-white px-[23px] py-[21px] shadow-[0_3px_12px_rgba(31,56,74,0.03)] max-[560px]:px-[14px]"
          id="kbs-rules"
          aria-labelledby="kbs-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[9px] font-bold tracking-[1.3px] text-[#778a9a]">
                DOMAIN KNOWLEDGE EXPLANATION
              </p>
              <h2
                className="mt-[7px] text-lg font-semibold text-[#1c3447]"
                id="kbs-heading"
              >
                Aturan KBS
              </h2>
              <p className="mt-2 text-[11px] leading-[1.7] text-[#7a8b98]">
                Tinjau aturan berbasis pengetahuan yang cocok dengan profil
                transaksi saat ini.
              </p>
            </div>
            <button
              className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-md bg-[#235d66] px-3.5 text-[10px] font-semibold text-white transition hover:bg-[#194d56] disabled:cursor-not-allowed disabled:opacity-55"
              type="button"
              onClick={() => void handleKbsRequest()}
              disabled={!metadata || isKbsLoading}
            >
              {isKbsLoading ? "Menganalisis..." : "Jalankan analisis KBS"}
            </button>
          </div>

          {kbsError && (
            <p
              className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-800"
              role="alert"
            >
              {kbsError}
            </p>
          )}

          {isKbsLoading ? (
            <p className="mt-5 text-[11px] text-[#738392]" role="status">
              Memeriksa aturan yang sesuai...
            </p>
          ) : kbsResult ? (
            <div className="mt-5">
              <p className="mb-5 text-[11px] text-[#405565]">
                <strong className="font-semibold text-[#1c3447]">
                  {kbsResult.triggered_count} dari {kbsResult.total_rules}
                </strong>{" "}
                aturan terpicu untuk profil ini.
              </p>
              {kbsResult.triggered_count === 0 ? (
                <p className="rounded-md border border-[#e5ebef] bg-[#f7f9fa] px-3 py-3 text-[10px] text-[#738392]">
                  Tidak ada aturan yang cocok dengan profil transaksi saat ini.
                </p>
              ) : (
                <div className="grid gap-5">
                  {Object.entries(kbsResult.by_category).map(
                    ([category, rules]) => (
                      <div key={category}>
                        <h3 className="mb-2 text-[11px] font-semibold text-[#405565]">
                          {category}
                        </h3>
                        <div className="grid gap-2.5">
                          {rules.map((rule) => (
                            <article
                              className="rounded-md border border-[#e5ebef] bg-[#f9fbfc] px-3.5 py-3"
                              key={rule.rule_id}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <strong className="text-[10px] font-semibold text-[#235d66]">
                                  {rule.rule_id}
                                </strong>
                                <span className="text-[9px] text-[#84939e]">
                                  {rule.reference}
                                </span>
                              </div>
                              <p className="mt-2 text-[10px] font-medium text-[#405565]">
                                {rule.finding}
                              </p>
                              <p className="mt-1 text-[10px] leading-[1.6] text-[#738392]">
                                {rule.implication}
                              </p>
                            </article>
                          ))}
                        </div>
                      </div>
                    ),
                  )}
                </div>
              )}
            </div>
          ) : !kbsError ? (
            <p className="mt-5 text-[10px] text-[#84939e]">
              Pilih menu Aturan KBS atau jalankan analisis untuk melihat
              aturan domain yang terpicu.
            </p>
          ) : null}
        </section>

        {error && apiState !== "offline" && (
          <div
            className="mt-4 grid gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-[15px] py-3 text-[11px] text-rose-800"
            role="alert"
          >
            <strong>Prediksi gagal</strong>
            <span className="break-all text-[10px] text-rose-900">{error}</span>
          </div>
        )}

        <footer className="mt-[25px] flex justify-between gap-3 text-[8px] tracking-[0.5px] text-[#9aa6ae] max-[560px]:flex-col">
          <span>TRANSPARENT INVESTMENT INTENTION ANALYSIS</span>
        </footer>
      </main>
    </div>
  );
}
