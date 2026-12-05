# Next.js frontend

Fase awal migrasi mencakup halaman Quick Mode prediksi. Styling menggunakan
Tailwind CSS v4.

## Menjalankan frontend dan backend lokal

Install dependency frontend satu kali, lalu jalankan dari folder ini:

```powershell
npm install
npm run dev
```

`npm run dev` menjalankan FastAPI pada port `8001` menggunakan Python di
`..\venv` dan memulai Next.js setelah endpoint health FastAPI siap. Buka
`http://localhost:3000`. Perintah ini juga memakai ulang FastAPI di port `8001`
yang sudah berjalan.

Jika virtual environment Python berada di lokasi lain, atur
`PYTHON_EXECUTABLE` ke path interpreter sebelum menjalankan perintah.

## Menjalankan frontend saja

Jika FastAPI sudah berjalan atau menggunakan backend di host berbeda, jalankan:

```powershell
npm run dev:web
```

Atur `NEXT_PUBLIC_API_BASE_URL` ke alamat FastAPI. Untuk pengembangan lokal,
origin frontend `http://localhost:3000` dan `http://127.0.0.1:3000` diizinkan
secara default; konfigurasi `FRONTEND_ORIGIN` dapat menimpanya.
