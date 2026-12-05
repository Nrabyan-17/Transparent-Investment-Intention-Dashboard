"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  getMetadata,
  predict,
  type ApiMetadata,
  type PredictionResult,
} from "@/lib/api";
import styles from "./prediction.module.css";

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

function formatPercent(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value);
}

function riskTone(label: string): string {
  return `tone_${label.toLowerCase()}`;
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
          total_sold: roundForInput(
            defaultValue(defaults, "total_sold", 3000),
          ),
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
  }, []);

  function updateInput(key: keyof QuickInputs, value: number) {
    setInputs((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!metadata) return;

    setIsSubmitting(true);
    setError("");

    const features: Record<string, number> = {
      ...metadata.feature_defaults,
      ...inputs,
      log_avg_value: Math.log1p(inputs.avg_transaction_value),
      sell_to_buy_value_ratio:
        inputs.total_sold / Math.max(inputs.total_invested, 1),
    };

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

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <div className={styles.brandMark}>TI</div>
          <div>
            <strong>Transparent</strong>
            <span>Investment Intelligence</span>
          </div>
        </div>
        <p className={styles.navLabel}>WORKSPACE</p>
        <nav className={styles.navigation} aria-label="Navigasi utama">
          <a className={styles.navActive} href="#prediction">
            <span aria-hidden="true">↗</span> Prediksi
          </a>
          <span className={styles.navDisabled} aria-disabled="true">
            Penjelasan SHAP <small>Segera</small>
          </span>
          <span className={styles.navDisabled} aria-disabled="true">
            Aturan KBS <small>Segera</small>
          </span>
        </nav>
        <div className={styles.sidebarBottom}>
          <span className={`${styles.statusDot} ${styles[`status_${apiState}`]}`} />
          <div>
            <strong>{statusLabel}</strong>
            <span>FastAPI · localhost:8000</span>
          </div>
        </div>
      </aside>

      <main className={styles.main} id="prediction">
        <header className={styles.pageHeader}>
          <div>
            <p className={styles.eyebrow}>DECISION SUPPORT SYSTEM / FASE 1</p>
            <h1>Investment intention</h1>
            <p className={styles.subtitle}>
              Prediksi profil risiko investor dengan proses yang transparan.
            </p>
          </div>
          <div className={styles.modelBadge}>
            <span className={styles.modelPulse} />
            <div>
              <span>MODEL AKTIF</span>
              <strong>{metadata?.model_name ?? "Memuat model..."}</strong>
            </div>
          </div>
        </header>

        {apiState === "offline" && (
          <div className={styles.errorBanner} role="alert">
            <strong>Backend belum terhubung</strong>
            <span>{error}</span>
            <code>uvicorn backend.main:app --reload</code>
          </div>
        )}

        <div className={styles.contentGrid}>
          <section className={styles.card}>
            <div className={styles.cardHeading}>
              <div>
                <p className={styles.sectionEyebrow}>INPUT INVESTOR</p>
                <h2>Profil transaksi</h2>
              </div>
              <span className={styles.modeTag}>QUICK MODE</span>
            </div>
            <p className={styles.cardDescription}>
              Isi enam indikator utama. Fitur lainnya menggunakan median data
              training, seperti Quick Mode pada dashboard Streamlit.
            </p>

            <form onSubmit={handleSubmit}>
              <div className={styles.fieldGrid}>
                <label className={styles.field}>
                  <span>Total investasi</span>
                  <div className={styles.inputWrap}>
                    <span className={styles.inputPrefix}>€</span>
                    <input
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
                  <small>Akumulasi nilai pembelian</small>
                </label>

                <label className={styles.field}>
                  <span>Kapasitas investasi</span>
                  <select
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
                  <small>Kategori kapasitas modal</small>
                </label>

                <label className={styles.field}>
                  <span>Rata-rata jeda transaksi</span>
                  <div className={styles.inputWrap}>
                    <input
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
                    <span className={styles.inputSuffix}>hari</span>
                  </div>
                  <small>Rata-rata hari antar transaksi</small>
                </label>

                <label className={styles.field}>
                  <span>Total nilai penjualan</span>
                  <div className={styles.inputWrap}>
                    <span className={styles.inputPrefix}>€</span>
                    <input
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
                  <small>Akumulasi nilai penjualan</small>
                </label>

                <label className={styles.field}>
                  <span>Nilai transaksi rata-rata</span>
                  <div className={styles.inputWrap}>
                    <span className={styles.inputPrefix}>€</span>
                    <input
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
                  <small>Fitur log dihitung otomatis</small>
                </label>

                <label className={styles.field}>
                  <span>Saham unik yang diperdagangkan</span>
                  <input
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
                  <small>Jumlah saham berbeda</small>
                </label>
              </div>

              <div className={styles.formFooter}>
                <span>33 fitur model · sisanya memakai nilai median</span>
                <button
                  className={styles.submitButton}
                  type="submit"
                  disabled={!metadata || isSubmitting}
                >
                  {isSubmitting ? "Memproses..." : "Jalankan prediksi"}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </form>
          </section>

          <section
            className={`${styles.card} ${styles.resultCard}`}
            aria-live="polite"
          >
            {result ? (
              <>
                <div className={styles.cardHeading}>
                  <div>
                    <p className={styles.sectionEyebrow}>HASIL MODEL</p>
                    <h2>Profil terprediksi</h2>
                  </div>
                  <span className={styles.resultCheck}>✓</span>
                </div>
                <div
                  className={`${styles.predictionHero} ${styles[riskTone(result.predicted_label)] ?? ""}`}
                >
                  <span>INVESTMENT INTENTION</span>
                  <strong>{result.predicted_label}</strong>
                  <p>
                    Keyakinan model <b>{formatPercent(result.confidence)}</b>
                  </p>
                </div>
                <div className={styles.probabilityHeader}>
                  <h3>Distribusi probabilitas</h3>
                  <span>Semua profil</span>
                </div>
                <div className={styles.probabilityList}>
                  {Object.entries(result.probabilities)
                    .sort(([, left], [, right]) => right - left)
                    .map(([label, probability]) => (
                      <div className={styles.probabilityRow} key={label}>
                        <div className={styles.probabilityLabel}>
                          <span>{label}</span>
                          <strong>{formatPercent(probability)}</strong>
                        </div>
                        <div className={styles.progressTrack}>
                          <div
                            className={`${styles.progressBar} ${styles[riskTone(label)] ?? ""}`}
                            style={{ width: `${probability * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                </div>
                <p className={styles.resultNote}>
                  Prediksi ini merupakan dukungan keputusan, bukan nasihat
                  investasi. Tinjau profil sebelum mengambil keputusan.
                </p>
              </>
            ) : (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>✳</div>
                <p className={styles.sectionEyebrow}>HASIL PREDIKSI</p>
                <h2>Siap menganalisis</h2>
                <p>
                  Lengkapi indikator investor lalu jalankan prediksi. Hasil dan
                  distribusi probabilitas akan tampil di sini.
                </p>
                <div className={styles.emptyFoot}>
                  <span>01</span> Prediksi transparan <i /> <span>02</span>{" "}
                  Penjelasan menyusul
                </div>
              </div>
            )}
          </section>
        </div>

        {error && apiState !== "offline" && (
          <div className={styles.errorBanner} role="alert">
            <strong>Prediksi gagal</strong>
            <span>{error}</span>
          </div>
        )}

        <footer className={styles.pageFooter}>
          <span>TRANSPARENT INVESTMENT INTENTION ANALYSIS</span>
          <span>Next.js frontend · FastAPI backend</span>
        </footer>
      </main>
    </div>
  );
}
