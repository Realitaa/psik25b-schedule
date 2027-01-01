# ClassTime

[![Nuxt 4](https://img.shields.io/badge/Nuxt-4.5-00DC82?logo=nuxt&labelColor=020420)](https://nuxt.com)
[![Nuxt UI](https://img.shields.io/badge/Nuxt%20UI-v4-00DC82?logo=nuxt&labelColor=020420)](https://ui.nuxt.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&labelColor=020420)](https://www.typescriptlang.org/)
[![NuxtHub](https://img.shields.io/badge/NuxtHub-Cloudflare%20D1-000000?logo=cloudflare&labelColor=020420)](https://hub.nuxt.com)

Jadwal kuliah, tugas, dan kontak dosen untuk satu kelas, lengkap dengan halaman kelola untuk pengurusnya. Dibangun menggunakan **Nuxt 4**, **Nuxt UI v4**, dan **NuxtHub (Cloudflare D1 / SQLite)**.

---

## 🚀 Fitur Utama

### 📖 Portal Publik (`/`)
* **Kuliah berikutnya (`ScheduleNowHeadline`)**: kuliah yang sedang berlangsung atau berikutnya, diperbarui otomatis, beserta perubahan jadwal minggu ini dan minggu depan.
* **Jadwal mingguan (`ScheduleWeekView`)**: pita minggu semester per blok, lalu jadwal minggu yang dipilih. Pertemuan yang dipindah atau ditiadakan ditandai di jam aslinya, dan kuliah yang berlanjut setelah bloknya diberi tanda.
* **Mata kuliah**: blok, waktu kuliah, dan dosen. Tiap mata kuliah punya warna tetap.
* **Tugas, event, dan info**: bisa disaring per mata kuliah, termasuk yang sudah lewat.
* **Dosen**: nama, singkatan, NIP, dan tautan WhatsApp (`wa.me`).
* **Mode terang dan gelap**: warna dan font diatur di `app/assets/css/main.css`.

### 🔐 Halaman kelola (`/dashboard`)
* **Jadwal**: pindahkan satu pertemuan (boleh lebih awal atau ke minggu lain), pindahkan seterusnya, tiadakan, atau tambah kuliah sekali. Hasilnya terlihat sebelum disimpan. Dua kuliah tidak bisa disimpan di waktu yang sama, tetapi pertemuan yang sama boleh berubah jadi daring atau ganti ruang.
* **Blok**: tahun ajaran aktif, tanggal tiap blok, dan linimasa semester. Semester baru langsung punya dua blok.
* **Mata kuliah dan tugas**: satu mata kuliah bisa ada di beberapa blok, dengan beberapa waktu kuliah per minggu, dan boleh selesai sebelum atau sesudah bloknya berakhir. Daftar tugas, event (ujian, presentasi), dan info ada di halaman yang sama.
* **Dosen**: tambah, ubah, dan hapus.
* **Hari libur**: disimpan di database. Sinkronisasi membandingkan dulu dengan tanggalmerah.upset.dev, lalu hanya menerapkan perubahan yang dipilih. Pengurus juga bisa menambah dan mengubah sendiri.

Semua API yang mengubah data membutuhkan login (`server/middleware/require-login.ts`). Logika jadwal ada di `shared/utils/week.ts` dan dipakai bersama oleh server dan tampilan.

---

## 🛠️ Teknologi & Libs

* **Framework**: [Nuxt 4](https://nuxt.com)
* **UI & Styling**: [Nuxt UI v4](https://ui.nuxt.com) + [Tailwind CSS v4](https://tailwindcss.com)
* **Database & ORM**: [NuxtHub](https://hub.nuxt.com) + [Drizzle ORM](https://orm.drizzle.team) (SQLite / Cloudflare D1)
* **Authentication**: [nuxt-auth-utils](https://github.com/Atinux/nuxt-auth-utils)
* **Icons**: [Iconify / Lucide & Simple Icons](https://iconify.design)
* **Code Quality**: ESLint (`@nuxt/eslint`) + `vue-tsc`

---

## 💻 Cara Menjalankan Proyek

### 1. Prasyarat
Pastikan Node.js dan `pnpm` sudah terpasang di sistem Anda.

### 2. Instalasi Dependensi
```bash
pnpm install
```

### 3. Generasi Tipe Nuxt
```bash
npx nuxi prepare
```

### 4. Menyiapkan Database Lokal
Salin `.env.example` menjadi `.env` lalu isi, kemudian:
```bash
pnpm db:migrate:local
pnpm db:seed:local
```
Seeder mengisi data contoh yang tanggalnya dihitung dari hari ini: minggu ini selalu berada di awal Blok 2, lengkap dengan kuliah yang dipindah, ditiadakan, dan berlanjut dari Blok 1. Hari libur diambil dari API. Untuk mengulang dari awal, misalnya setelah beberapa minggu:
```bash
pnpm db:reset:local
pnpm db:seed:local
```
Keduanya hanya menyentuh database di komputer Anda. Akun pengurus tidak ikut dihapus.

### 5. Menjalankan Server Pengembangan
```bash
pnpm dev
```
Akses aplikasi di browser pada alamat `http://localhost:3000`.

### 6. Mengganti Nama Aplikasi
Nama bawaannya ClassTime. Untuk memakai nama lain, isi di `.env`:
```bash
NUXT_APP_NAME=OurClass
```
Nama ini dipakai di navigasi, judul tab, pratinjau tautan, dan aplikasi terpasang (PWA). Nilainya dibaca saat build, jadi build atau deploy ulang setelah mengubahnya. Untuk deploy lewat GitHub Actions, isi sebagai variabel repositori `NUXT_APP_NAME` (Settings → Secrets and variables → Actions → Variables).

Ikon aplikasi tidak memuat nama, dan dibuat dengan `python3 scripts/generate_pwa_icons.py`.

---

## 📦 Perintah Skrip (`Scripts`)

| Perintah | Deskripsi |
| :--- | :--- |
| `pnpm dev` | Menjalankan dev server Nuxt pada port 3000 |
| `pnpm build` | Membangun bundle aplikasi untuk produksi |
| `pnpm preview` | Menjalankan preview lokal hasil build produksi |
| `pnpm typecheck` | Menjalankan pemeriksaan tipe TypeScript via `vue-tsc` |
| `pnpm lint` | Menjalankan pemeriksaan linter ESLint |
| `pnpm db:migrate:local` | Menjalankan migrasi di database lokal |
| `pnpm db:seed:local` | Mengisi data contoh, hanya bila database lokal masih kosong |
| `pnpm db:reset:local` | Mengosongkan database lokal dengan konfirmasi (`--yes` untuk melewati) |
| `pnpm postinstall` | Generasi otomatis tipe `.nuxt` (`nuxi prepare`) |

---

## 📄 Lisensi

Proyek ini dilindungi di bawah lisensi [MIT](LICENSE).
