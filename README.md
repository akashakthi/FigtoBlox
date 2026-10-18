# FigtoBlox — Private Figma ↔ Roblox Studio UI Bridge

**FigtoBlox** adalah *toolchain* pribadi untuk mengonversi desain UI dari **Figma** menjadi hierarki instance **Roblox Studio** (`ScreenGui`, `SurfaceGui`, `BillboardGui`) yang tetap *editable*, presisi, mendukung *auto-upload* gambar via Roblox Open Cloud, serta memiliki fitur **Live Sync (In-Place Diffing)** yang tidak menimpa *script* atau perubahan manual di Studio.

---

## Daftar Isi

1. [Arsitektur & Alur Kerja](#1-arsitektur--alur-kerja)
2. [Struktur Folder Repository](#2-struktur-folder-repository)
3. [Persiapan di Komputer Baru (Clone & Setup)](#3-persiapan-di-komputer-baru-clone--setup)
4. [Cara Pasang & Pakai](#4-cara-pasang--pakai)
   - [A. Menjalankan Local Bridge Server](#a-menjalankan-local-bridge-server)
   - [B. Memasang Plugin di Figma Desktop](#b-memasang-plugin-di-figma-desktop)
   - [C. Memasang Plugin di Roblox Studio](#c-memasang-plugin-di-roblox-studio)
   - [D. Konfigurasi Roblox Open Cloud API Key (Auto-Upload Gambar)](#d-konfigurasi-roblox-open-cloud-api-key-auto-upload-gambar)
5. [Alur Penggunaan Sehari-hari](#5-alur-penggunaan-sehari-hari)
6. [Konvensi Layer & Tag Interaksi](#6-konvensi-layer--tag-interaksi)
7. [Dokumen Perencanaan & Analisis Referensi](#7-dokumen-perencanaan--analisis-referensi)

---

## 1. Arsitektur & Alur Kerja

```mermaid
flowchart LR
    A["Figma Desktop Plugin\n(figma-plugin)"] -->|"1. Baca Selection + Export PNG"| B["Blueprint JSON + Asset Manifest"]
    B -->|"2a. Live via localhost:8790"| C["Local Bridge Server\n(bridge-local)"]
    B -->|"2b. Manual JSON / File"| D["Roblox Studio Plugin\n(studio-plugin)"]
    C -->|"3. Auto-Upload PNG (Opsional)\n+ Cache SHA-256"| E["Roblox Open Cloud\nAssets API"]
    E -->|"Decal Asset ID"| C
    C -->|"4. Live Sync / Poll"| D
    D -->|"5. Build / Reconcile Tree\n+ Resolve Decal → Image ID"| F["StarterGui / Workspace\n(Editable Roblox UI)"]
```

### Tiga Komponen Utama:
1. **`figma-plugin/` (TypeScript + HTML UI):**
   - Membaca *frame/selection* di Figma melalui Figma Plugin API.
   - Menormalisasi posisi, ukuran, warna, *auto-layout* (`UIListLayout` / `UIGridLayout` / `UIPadding`), *corner radius* (`UICorner`), *stroke* (`UIStroke`), *gradient* (`UIGradient`), dan *shadow* (`UIShadow`).
   - Memilih secara cerdas mana layer yang menjadi **Native Roblox Instance** dan mana vektor/dekorasi kompleks yang di-*raster/bake* menjadi **PNG**.
   - Menampilkan **Diagnostics & Structure Preview** sebelum dikirim.
2. **`bridge-local/` (Local Service di `http://localhost:8790`):**
   - Jembatan lokal di PC kamu sendiri (tanpa biaya *cloud* / *subscription*).
   - Menyimpan antrian *blueprint* untuk fitur **Live Sync** antara Figma dan Roblox Studio.
   - *(Opsional)* Meng-upload gambar PNG ke **Roblox Open Cloud Assets API** menggunakan API Key pribadi kamu, lengkap dengan **SHA-256 Content Cache** agar gambar yang tidak berubah tidak pernah di-upload ulang.
3. **`studio-plugin/` (Luau Roblox Studio Plugin):**
   - Membangun hierarki UI di `StarterGui` secara *verbatim* dari Blueprint JSON.
   - **Kalibrasi Font Otomatis:** Menyesuaikan *em-ratio* dan *baseline* antara font Figma dan 42 font bawaan Roblox.
   - **Resolusi Decal → Image ID:** Mengubah Decal ID hasil upload Open Cloud menjadi Image ID (`rbxassetid://...`) secara otomatis dengan `game:GetObjects()`, lengkap dengan *placeholder* ungu saat gambar masih dimoderasi Roblox.
   - **Live Sync In-Place Diffing:** Meng-update desain berdasarkan `FigmaNodeId` dan atribut `FW_Owned` tanpa menghapus `LocalScript`, `Script`, atau child tambahan yang kamu pasang di Studio.
   - **UI Tools:** Konverter cepat **Scale ↔ Offset**, *9-point Anchor Snapping*, dan pengubah kelas elemen (`Frame` ↔ `TextButton` ↔ `ImageButton` ↔ `ScrollingFrame`).

---

## 2. Struktur Folder Repository

```text
FigtoBlox/
├── README.md                          # Panduan utama instalasi, arsitektur, dan penggunaan
├── .gitignore                         # Melindungi .env (API Key), node_modules, dan file sementara
├── .env.example                       # Template konfigurasi untuk bridge-local
├── docs/
│   ├── PROMPT_IMPROVE_AI_FIGMA_ROBLOX.md    # Master AI System Prompt, dual-bridge workflow, & quality rules
│   ├── UI_UNIFIED_PLAN.md                   # Master plan modal UI (Daily Tasks, Settings, Rewards, RacePrep)
│   ├── PROMPT_IMPLEMENT_TOONY_HUD.md        # Prompt & helper Luau untuk HUD 3D Jelly Cushion
│   ├── FIGMA_ROBLOX_PRIVATE_PLUGIN_PLAN.md  # Rencana teknis, tahapan (P0-P3), dan acceptance criteria
│   └── REFERENCE_ANALYSIS.md                # Dokumentasi teknis hasil bedah arsitektur referensi
├── figma-desktop-bridge/              # Plugin Figma Desktop Bridge & MCP server untuk manipulasi AI kanvas
│   ├── plugin/                        # Manifest, code.js, ui.html untuk Figma Desktop (Plugins -> Development)
│   ├── mcp-server/                    # MCP bridge-session runner untuk Codex / Claude / Antigravity
│   └── README.md                      # Panduan lengkap setup & pemakaian Figma Desktop Bridge
├── schema/                            # Kontrak JSON Schema untuk Blueprint & Asset Manifest
├── figma-plugin/                      # Source code plugin exporter Figma ke Roblox Studio (TypeScript)
├── bridge-local/                      # Local server (localhost:8790) untuk Live Sync & Open Cloud Upload
├── studio-plugin/                     # Source code plugin importer Roblox Studio (Luau / Rojo)
├── fixtures/                          # Contoh payload blueprint JSON untuk pengujian
└── reference/                         # (Di-ignore Git) File referensi lokal (.rbxm & hasil ekstraksi)
```

---

## 3. Persiapan di Komputer Baru (Clone & Setup)

Karena repository ini tersimpan di GitHub (`https://github.com/akashakthi/FigtoBlox`), kamu bisa menggunakannya di komputer/laptop mana saja dengan langkah berikut:

```powershell
# 1. Clone repository
git clone https://github.com/akashakthi/FigtoBlox.git
cd FigtoBlox

# 2. Salin template environment untuk Local Bridge
Copy-Item .env.example .env
```

> [!IMPORTANT]
> File `.env` sudah masuk di `.gitignore` sehingga **API Key Roblox kamu tidak akan pernah ter-upload ke GitHub**. Setiap kali pindah PC baru, cukup isi ulang file `.env` di PC tersebut.

---

## 4. Cara Pasang & Pakai

### A. Menjalankan Local Bridge Server (`localhost:8790`)
Local Bridge menghubungkan Figma Desktop langsung ke Roblox Studio tanpa perlu internet/server pihak ketiga (menggunakan Node.js bawaan tanpa dependency eksternal):

- **Cara Cepat (Klik 2x):** Jalankan file [`start-bridge.bat`](./start-bridge.bat) di root folder ini.
- **Atau via Terminal:**
  ```powershell
  node bridge-local/server.mjs
  ```
- Server akan aktif di `http://localhost:8790` dan sudah memuat contoh kode siap pakai: **`SHOP01`**.

### B. Memasang Plugin di Figma Desktop
File hasil build (`figma-plugin/dist/code.js`) **sudah disertakan langsung di repository**, sehingga tidak wajib menjalankan `npm install`:
1. Buka aplikasi **Figma Desktop**.
2. Buka file desain kamu, lalu klik menu **Plugins** → **Development** → **Import plugin from manifest...**
3. Pilih file [`figma-plugin/manifest.json`](./figma-plugin/manifest.json) dari folder project ini.
4. Untuk menjalankan plugin: klik kanan di kanvas → **Plugins** → **Development** → **FigtoBlox — Roblox UI Bridge**.
5. *(Opsional)* Jika kamu mengedit [`figma-plugin/src/code.js`](./figma-plugin/src/code.js), jalankan `node figma-plugin/build.mjs` untuk memperbarui `dist/code.js`.

### C. Memasang Plugin di Roblox Studio
File plugin siap pakai ([`dist/FigtoBlox.rbxm`](./dist/FigtoBlox.rbxm)) **sudah disertakan di repository** (dan di PC ini sudah otomatis terpasang di `%LOCALAPPDATA%\Roblox\Plugins\FigtoBlox.rbxm`):
- **Cara Cepat di PC Baru:** Jalankan script installer:
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\install-studio-plugin.ps1
  ```
- **Atau Salin Manual:** Copy file [`dist/FigtoBlox.rbxm`](./dist/FigtoBlox.rbxm) ke folder `%LOCALAPPDATA%\Roblox\Plugins\`.
- Buka **Roblox Studio** → buka tab **Plugins** → klik tombol **FigtoBlox** atau **UI Tools**.
- Saat pertama kali terhubung ke `localhost:8790`, Studio akan meminta izin HTTP untuk `localhost` — klik **Allow**.

### D. Konfigurasi Roblox Open Cloud API Key (Auto-Upload Gambar)
Jika kamu ingin gambar/vektor dari Figma otomatis di-upload ke akun/grup Roblox kamu tanpa lewat Asset Manager manual:

1. Buka [Roblox Creator Hub — API Keys](https://create.roblox.com/dashboard/credentials).
2. Klik **Create API Key**:
   - **Name:** `FigtoBlox Local Bridge`
   - **Access Permissions:** Tambahkan **`assets`** → centang **`Read`** dan **`Write`**.
   - **IP Allowlist:** Masukkan `0.0.0.0/0` (agar tidak gagal saat IP internet rumah berubah).
3. Salin API Key yang muncul, lalu masukkan ke file `.env` di root project atau `bridge-local/.env`:
   ```env
   PORT=8790
   ROBLOX_API_KEY=isi_api_key_open_cloud_kamu_di_sini
   ROBLOX_CREATOR_TYPE=User          # Pilih "User" atau "Group"
   ROBLOX_CREATOR_ID=123456789       # Isi User ID atau Group ID Roblox kamu
   ```

---

## 5. Alur Penggunaan Sehari-hari

### Cara 1: Mode Live Sync (Otomatis & Real-time via Local Bridge)
1. Pastikan **Local Bridge** menyala (`npm run start` di `bridge-local`).
2. Di **Roblox Studio**, buka panel **FigtoBlox**, pilih tab **Live**, dan aktifkan **Live Sync + Auto-Sync**.
3. Di **Figma Desktop**, klik Frame UI yang ingin kamu kirim, buka plugin **FigtoBlox**, cek preview/diagnostics, lalu klik **Send to Studio**.
4. Desain langsung muncul di `StarterGui` dalam hitungan detik!
5. Kalau kamu mengubah warna, teks, atau posisi di Figma lalu klik **Send to Studio** lagi, plugin akan **meng-update elemen yang berubah saja** tanpa merusak `LocalScript` yang sudah kamu tulis di dalam UI tersebut.

### Cara 2: Mode Manual / JSON Code (Tanpa Local Bridge / Tanpa API Key)
1. Di plugin **Figma**, pilih Frame lalu klik **Export JSON Blueprint** (dan unduh ZIP gambar bila ada).
2. Di **Roblox Studio**, buka panel **FigtoBlox**, tempelkan (*paste*) JSON Blueprint atau masukkan kode impor, lalu klik **Import**.
3. Untuk gambar manual, upload melalui Roblox **Asset Manager** lalu tempelkan `rbxassetid://` pada tabel mapping asset di plugin.

---

## 6. Konvensi Layer & Tag Interaksi

Kamu bisa mengatur perilaku elemen langsung dari panel plugin atau dengan menambahkan akhiran (*tag*) pada nama layer di Figma:

| Tag Nama Layer di Figma | Hasil di Roblox Studio |
|---|---|
| `Shop_button` | Dikonversi menjadi `TextButton` / `ImageButton` dengan efek *hover/press* |
| `ShopModal_panel` | Ditandai sebagai panel modal yang bisa dibuka/ditutup |
| `BtnShop_open:ShopModal` | Tombol yang otomatis membuka `ShopModal` saat diklik |
| `BtnExit_close` | Tombol untuk menutup panel induknya |
| `TabItems_tab` | Tombol navigasi tab di dalam grup tab |
| `ItemList_scroll` | Dikonversi menjadi `ScrollingFrame` dengan perhitungan `CanvasSize` otomatis |
| `Cards_grid` | Menggunakan `UIGridLayout` + `UIPadding` |
| `Menu_list` | Menggunakan `UIListLayout` |
| `Search_textbox` | Dikonversi menjadi `TextBox` dengan teks desain sebagai `PlaceholderText` |
| `Coins_bind:Player.Coins` | Mengikat teks label ke sumber data runtime / atribut pemain |
| `Artwork_img` / `_bake` | Memaksa layer (beserta anak-anaknya) di-*raster* menjadi satu gambar PNG utuh |

---

## 7. Dokumen Perencanaan & Analisis Referensi

- **[FIGMA_ROBLOX_PRIVATE_PLUGIN_PLAN.md](docs/FIGMA_ROBLOX_PRIVATE_PLUGIN_PLAN.md):** Dokumen rencana induk (*master plan*), pembagian prioritas fitur (**P0, P1, P2, P3**), aturan integrasi repo, dan kriteria pengujian (*acceptance criteria*).
- **[REFERENCE_ANALYSIS.md](docs/REFERENCE_ANALYSIS.md):** Catatan teknis hasil analisis statis terhadap arsitektur plugin referensi (`Framewisp.rbxm`), mencakup struktur JSON Blueprint, rumus kalibrasi font, algoritma rekonsiliasi *Live Sync*, dan konversi *Scale ↔ Offset*.
