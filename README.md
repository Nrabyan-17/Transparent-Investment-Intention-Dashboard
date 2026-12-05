# Transparent-Investment-Intention-Dashboard
Projek ini merupakan dashboard sistem berbasis pengetahuan yang mampu menganalisis niat investasi dari investor secara transparan dan memberikan penjelasan di balik setiap rekomendasi instrumen investasi.

## Backend FastAPI

FastAPI menjalankan model Python dan aturan KBS yang sudah ada tanpa mengganti
dashboard Streamlit. Dari root proyek, aktifkan virtual environment lalu jalankan:

```powershell
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:FRONTEND_ORIGIN = "http://localhost:3000"
uvicorn backend.main:app --reload
```

API tersedia di `http://localhost:8000`; dokumentasi interaktif tersedia di
`http://localhost:8000/docs`.

- `GET /api/v1/health` memeriksa kesiapan model.
- `GET /api/v1/metadata` mengembalikan nama model, nama fitur input, median
  data training sebagai nilai awal frontend, dan label output.
- `POST /api/v1/predict` mengembalikan kelas prediksi dan probabilitas.
- `POST /api/v1/explanations/shap` mengembalikan 10 kontribusi fitur SHAP teratas.
- `POST /api/v1/explanations/kbs` mengembalikan aturan KBS yang terpicu.

Endpoint prediksi dan penjelasan menerima body dengan bentuk yang sama. Contoh
PowerShell berikut mengirim seluruh fitur default dari endpoint metadata:

```powershell
$metadata = Invoke-RestMethod http://localhost:8000/api/v1/metadata
$body = @{ features = $metadata.feature_defaults } | ConvertTo-Json -Depth 5
Invoke-RestMethod -Method Post `
  -Uri http://localhost:8000/api/v1/predict `
  -ContentType "application/json" -Body $body
```

Kirim semua fitur yang tercantum di `/api/v1/metadata`; API menolak fitur yang
hilang/tidak dikenal dan nilai yang bukan angka finite. Pertahankan Streamlit
selama frontend Next.js dimigrasikan dan hasilnya dibandingkan.

## Frontend Next.js (fase 1)

Frontend Next.js saat ini memigrasikan **Quick Mode halaman prediksi**. Jalankan
backend FastAPI di terminal pertama seperti di atas, lalu jalankan frontend di
terminal kedua:

```powershell
cd frontend
npm install
npm run dev
```

Buka `http://localhost:3000`. Frontend mengambil nilai awal fitur dari metadata
FastAPI; enam fitur Quick Mode dapat diubah, sementara fitur lainnya memakai
median training. Untuk backend di alamat berbeda, atur
`NEXT_PUBLIC_API_BASE_URL` sebelum menjalankan Next.js. Tampilan frontend
menggunakan Tailwind CSS v4. Halaman lain tetap tersedia di Streamlit dan akan
dimigrasikan bertahap.
