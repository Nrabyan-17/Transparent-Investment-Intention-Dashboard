# Transparent Investment Intention Dashboard

Dashboard **Decision Support System (DSS)** untuk memprediksi profil niat
investasi berdasarkan data transaksi investor. Sistem menggabungkan model
machine learning dengan penjelasan **SHAP** dan aturan berbasis pengetahuan
(**KBS**) agar hasil prediksi lebih mudah ditinjau.

> Hasil sistem merupakan dukungan keputusan, bukan nasihat atau rekomendasi
> investasi.

## Fitur

- **Prediksi profil investasi** dan distribusi probabilitas menggunakan model
  yang telah dilatih.
- **Quick Mode** dengan enam indikator transaksi yang dapat diubah; fitur
  lainnya menggunakan nilai median dari data training.
- **Penjelasan SHAP** yang menampilkan hingga 10 kontribusi fitur teratas untuk
  prediksi saat ini.
- **Aturan KBS** yang menampilkan aturan domain yang terpicu, kategori,
  implikasi, dan referensinya.
- **Antarmuka Next.js** untuk prediksi dan penjelasan, serta dashboard Streamlit
  yang masih tersedia untuk halaman lain.

## Arsitektur

```text
Browser
  └── Next.js frontend (localhost:3000)
        └── FastAPI backend (localhost:8001)
              ├── model machine learning
              ├── SHAP explainer
              └── KBS rules

Dashboard Streamlit (localhost:8501) tetap tersedia secara terpisah.
```

FastAPI menyediakan prediksi dan penjelasan kepada frontend. Metadata model
menyediakan nama fitur serta nilai awal yang berasal dari median data training.
Endpoint prediksi dan penjelasan mengharuskan payload berisi semua fitur yang
diminta metadata.

## Teknologi

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS 4
- **Backend/API:** Python, FastAPI, Uvicorn, Pydantic
- **Machine learning dan data:** scikit-learn, XGBoost, pandas, NumPy, joblib
- **Explainability dan dashboard:** SHAP, Streamlit

## Menjalankan Aplikasi

### Prasyarat

- Python dengan dukungan dependency di `requirements.txt`
- Node.js dan npm yang kompatibel dengan Next.js 16
- Artefak model dan data training yang diperlukan oleh API

API memerlukan `models/best_model.pkl`, `models/label_encoder.pkl`,
`models/shap_explainer.pkl`, `models/model_metadata.json`, dan
`data/processed/X_train.csv`. Jika artefak tersebut belum tersedia, jalankan
notebook persiapan dan modeling yang sesuai sebelum memulai aplikasi.

### Instalasi

Dari root repositori, buat virtual environment Python dan instal dependency:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Lalu instal dependency frontend:

```powershell
cd frontend
npm install
```

### Jalankan Next.js dan FastAPI bersama-sama

Dari folder `frontend`:

```powershell
npm run dev
```

Perintah ini menggunakan virtual environment proyek (`venv`), menjalankan
FastAPI pada port `8001` jika belum aktif, menunggu API siap, lalu menjalankan
Next.js pada port `3000`. Buka `http://localhost:3000`.

Untuk memakai lokasi Python yang berbeda, atur `PYTHON_EXECUTABLE` sebelum
menjalankan perintah tersebut, misalnya:

```powershell
$env:PYTHON_EXECUTABLE = "C:\Python\python.exe"
npm run dev
```

### Jalankan backend dan frontend secara terpisah

Terminal pertama, dari root proyek:

```powershell
.\venv\Scripts\Activate.ps1
uvicorn backend.main:app --reload --port 8001
```

Terminal kedua:

```powershell
cd frontend
npm run dev:web
```

Frontend tersedia di `http://localhost:3000`. API tersedia di
`http://localhost:8001`, dengan dokumentasi interaktif di
`http://localhost:8001/docs`.

Secara default, FastAPI mengizinkan origin frontend lokal
`http://localhost:3000` dan `http://127.0.0.1:3000`. Untuk origin lain, atur
`FRONTEND_ORIGIN` menjadi daftar origin yang dipisahkan koma. Untuk backend di
alamat berbeda, atur `NEXT_PUBLIC_API_BASE_URL` sebelum menjalankan Next.js.

### Jalankan dashboard Streamlit

Dashboard Streamlit lama dapat dijalankan secara terpisah dari root proyek:

```powershell
.\venv\Scripts\Activate.ps1
streamlit run dashboard/app.py
```

Dashboard tersedia di `http://localhost:8501`.

## Endpoint API

| Method | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/api/v1/health` | Memeriksa kesiapan model dan API. |
| `GET` | `/api/v1/metadata` | Mendapatkan nama model, fitur, nilai default, dan label. |
| `POST` | `/api/v1/predict` | Menghasilkan profil prediksi dan probabilitas. |
| `POST` | `/api/v1/explanations/shap` | Mendapatkan hingga 10 kontribusi SHAP teratas. |
| `POST` | `/api/v1/explanations/kbs` | Mendapatkan aturan KBS yang terpicu. |

Endpoint `predict` dan `explanations` menerima body dengan bentuk berikut:

```json
{
  "features": {
    "nama_fitur": 1.0
  }
}
```

Gunakan daftar fitur lengkap dari `GET /api/v1/metadata`; fitur yang hilang,
tidak dikenal, atau memiliki nilai non-finite akan ditolak.

Contoh permintaan prediksi dari PowerShell:

```powershell
$metadata = Invoke-RestMethod http://localhost:8001/api/v1/metadata
$body = @{ features = $metadata.feature_defaults } | ConvertTo-Json -Depth 5
Invoke-RestMethod -Method Post `
  -Uri http://localhost:8001/api/v1/predict `
  -ContentType "application/json" -Body $body
```

## Struktur Proyek

```text
.
├── backend/              # FastAPI dan endpoint prediksi/penjelasan
├── dashboard/            # Dashboard Streamlit dan halaman-halamannya
├── data/processed/       # Dataset hasil preprocessing
├── docs/                 # Dokumentasi dan diagram proyek
├── dw_physical/          # SQL skema dan query data warehouse
├── frontend/             # Aplikasi Next.js
│   └── src/app/           # Halaman utama dashboard
├── models/               # Model, metadata, dan artefak SHAP
├── notebooks/            # Eksplorasi, preprocessing, modeling, explainability
├── reports/              # Laporan proyek
├── src/kbs/              # Mesin aturan KBS
└── requirements.txt      # Dependency Python
```

## Status Frontend

Frontend Next.js saat ini menyediakan Quick Mode prediksi, analisis SHAP, dan
analisis KBS. Halaman lain yang belum dimigrasikan masih dapat diakses melalui
dashboard Streamlit. Menu dan fitur penjelasan membutuhkan backend FastAPI
beserta artefak model yang siap.
