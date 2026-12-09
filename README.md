# Ritme To-do

Aplikasi Next.js untuk mengelola tugas. Data tugas disimpan di Google Sheets melalui Google Apps Script.

## Integrasi Google Sheets

1. Buat Google Spreadsheet baru.
2. Dari spreadsheet tersebut, buka **Extensions → Apps Script**.
3. Ganti isi `Code.gs` di editor Apps Script dengan kode dari [`apps-script/Code.gs`](./apps-script/Code.gs), lalu simpan. Script harus dibuat dari spreadsheet agar terikat ke spreadsheet tersebut.
4. Di pengaturan project Apps Script, buka **Project Settings → Script Properties**, tambahkan property:
   - **Property:** `API_KEY`
   - **Value:** buat secret acak yang panjang. Nilai ini harus sama dengan `APPS_SCRIPT_API_KEY` atau `API_KEY` di `.env.local`.
   
   Untuk membuat secret acak dari terminal:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
5. Pilih **Deploy → New deployment → Web app**:
   - **Execute as:** Me
   - **Who has access:** Anyone
6. Deploy dan salin URL Web app yang berakhiran `/exec`.
7. Salin `.env.example` menjadi `.env.local`, lalu isi URL deployment dan secret yang sama:

   ```env
   APPS_SCRIPT_URL=https://script.google.com/macros/s/ID_DEPLOYMENT/exec
   APPS_SCRIPT_API_KEY=secret-acak-yang-sama-dengan-Script-Properties
   ```

   Nama `API_KEY` juga didukung jika sudah digunakan di `.env.local`.

8. Restart server Next.js:

   ```bash
   npm run dev
   ```

Sheet `Tasks` dan header-nya akan dibuat otomatis saat aplikasi pertama kali diakses. Format kolomnya: `id`, `title`, `dueDate`, `completed`, `createdAt`.

Aplikasi memanggil endpoint Next.js `/api/tasks`; endpoint tersebut meneruskan permintaan ke Apps Script di sisi server. URL dan API key tidak dikirim ke kode browser. Jika sebelumnya ada tugas di `localStorage` dan sheet masih kosong, aplikasi akan mencoba memindahkannya ke sheet secara otomatis.

Jika muncul pesan **“Apps Script tidak menemukan doGet”** atau halaman HTML, pastikan fungsi di [`apps-script/Code.gs`](./apps-script/Code.gs) sudah disalin ke project Apps Script yang benar dan disimpan. Lalu buka **Deploy → Manage deployments → Edit → Version: New version → Deploy**. Gunakan kembali URL Web app `/exec` dari deployment tersebut di `.env.local`, lalu restart Next.js.

Untuk production, tambahkan `APPS_SCRIPT_URL` sebagai environment variable di platform hosting (misalnya Vercel), lalu redeploy. Jangan mengunggah `.env.local` ke Git.

> **Catatan akses:** API key membatasi pemanggilan langsung ke Apps Script, tetapi endpoint Next.js `/api/tasks` belum memakai autentikasi pengguna. Jadi siapa pun yang dapat mengakses aplikasi masih dapat mengubah tugas melalui endpoint tersebut. Tambahkan autentikasi pengguna sebelum mempublikasikan aplikasi untuk data sensitif.

## Menjalankan aplikasi

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

## Validasi

```bash
npm run lint
npm run build
```
