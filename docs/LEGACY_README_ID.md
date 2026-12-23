# FigtoBlox · Indonesian reference archive

Use the [current setup guide](START_HERE.md) for installation. Historical versions and test counts below describe earlier builds.

**1.2 · 10 November 2026:** status koneksi menunggu registrasi dokumen, acknowledgement setting + Reconnect, preview selection berurutan, review native/PNG + responsive + perubahan ekspor, receipt import Studio, dan pembanding PNG lokal. Motion bertambah menjadi 12 preset dengan Cubic/Back/Spring serta recipe button/pop/cascade; transisi bisa diinterupsi dari pose terakhir. [Panduan quality review](../docs/QUALITY_REVIEW_GUIDE.md), [plan dan bukti tes](../docs/IMPROVEMENT_PLAN_2026-11-10.md). Bukti otomatis/engine terisolasi dipisahkan dari penerimaan visual di Figma/Studio dan perangkat fisik.

**Status 1.2:** implementasi dan build selesai; 51 tes otomatis, tiga regresi panel browser, pembanding PNG, dan 14 cek engine terisolasi lolos. Plugin Studio sudah disalin ke folder plugin lokal. Verifikasi visual Figma → Studio, reproduksi toggle di Figma asli, serta pengujian perangkat fisik masih pending. Buka ulang plugin Figma dan restart Studio setelah pekerjaan/Play selesai untuk memuat versi baru.

Polish 1.1: native Grid/Wrap/flex, Hug dalam Offset/Constraints, scroll dinamis, mixed RichText, layered artwork/mask/shadow, diagnostics Fix/Reset, ZIP handoff, Assets gallery/history dan transaksi import. [Panduan, batas fitur dan bukti pengujian](../docs/POLISH_GUIDE.md). Scroll dan motion pada Achievement sudah diuji di Play; ZIP lewat bridge aktif, gallery dan ketahanan Live masih perlu verifikasi lanjutan.

**FigtoBlox** adalah *toolchain* pribadi untuk mengonversi desain UI dari **Figma** menjadi hierarki instance **Roblox Studio** (`ScreenGui`, `SurfaceGui`, `BillboardGui`) yang tetap *editable*, mendukung *auto-upload* gambar via Roblox Open Cloud, serta memiliki fitur **Live Sync (In-Place Diffing)** yang mempertahankan *script* dan child tambahan developer. Properti UI yang dikelola importer mengikuti ekspor dan dapat menimpa edit manual pada properti tersebut.

Tambahan 18 Oktober 2026: toggle **Scale/Offset**, resize **Fit / Design 1:1 shrink-only / Figma constraints**, sembilan preset animasi dengan preview panel dan runtime Roblox, serta skill Codex/Hermes `figtoblox`, `juice-animation` dan `game-ui-ux`. [Panduan fitur](../docs/RESPONSIVE_MOTION_GUIDE.md), [bukti pengujian dan batas](../docs/RESPONSIVE_MOTION_VERIFICATION.md). Library privat UI Resources tersedia di [gallery offline](../library/ui-resources/index.html), dengan [provenance/ketentuan](../library/ui-resources/README.md).

Skill [game-ui-ux](../skills/game-ui-ux/SKILL.md) memilih dan mengadaptasi panduan UI UX Pro Max + taste-skill untuk HUD/menu/game UI: mulai dari nol atau referensi, bangun di Figma, buat prototype, lalu export dan verifikasi di Roblox. [Sumber, versi dan keputusan adaptasi](../skills/game-ui-ux/references/sources.md) serta snapshot dan lisensi MIT ada di `third_party/design-skills/`. Dataset/CLI upstream tidak ikut dipasang. [Fixture achievement](../fixtures/achievement/README.md) menunjukkan batas artwork hybrid, kontrol native dan adapter prototype.

MCP mendukung **beberapa file Figma sekaligus** dan batch edit (12 tool). [Panduan dan hasil tes dua dokumen](../docs/MULTIFILE_FIGMA.md). UI achievement terbaru dibangun ulang dengan frame/teks/control native serta [artwork dekorasi hasil generate](../fixtures/achievement/generated/README.md), tanpa potongan screenshot.

Fondasi sebelum screen: skill [figtoblox-design-system](../skills/figtoblox-design-system/SKILL.md) dan [figtoblox-figma-authoring](../skills/figtoblox-figma-authoring/SKILL.md) mengadaptasi `figma-generate-library` dan `figma-use` untuk palette/font, komponen, naming, Auto Layout serta scroll yang sesuai exporter Roblox. Provenance dan perbedaan runtime dicatat di masing-masing skill; variabel/variants Figma tidak otomatis menjadi theme/state machine Roblox.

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
8. [MCP untuk Codex & Hermes](#8-mcp-untuk-codex--hermes)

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

# Optional only for asset uploads. Preserve any existing local configuration.
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
```

> [!IMPORTANT]
> Leave credentials blank for local tests. Keep real keys out of Git, prompts, screenshots and logs. The example works without creating an environment file.

---

## 4. Cara Pasang & Pakai

### A. Menjalankan Local Bridge Server (`localhost:8790`)
Local Bridge menghubungkan Figma Desktop langsung ke Roblox Studio. Install dependency sekali dengan `npm ci --prefix bridge-local`; internet diperlukan bila memakai auto-upload Open Cloud.

- **Kontrol koneksi langsung di plugin Figma:** toggle **Bridge ON/OFF** ada di header panel FigtoBlox. OFF menghentikan polling, MCP baru dan pengiriman dari file itu; preview lokal, Motion dan Copy JSON tetap tersedia. Pilihan disimpan per file pada perangkat ini. File Figma lain tetap bisa terhubung.
- Server lokal tetap berjalan di background agar toggle ON dapat menyambung kembali. Plugin Figma tidak bisa menjalankan atau menghentikan proses Node di Windows. Pekerjaan yang sudah dimulai sebelum OFF bisa tetap selesai. Bridge terbaru langsung menyembunyikan panel OFF dari daftar dokumen MCP dan membatalkan antrean yang belum dikirim; bridge lama tetap mengikuti toggle lokal, tetapi daftar MCP baru diperbarui setelah session kedaluwarsa.
- **Setup server lokal bila belum berjalan:**
  ```powershell
  node bridge-local/server.mjs
  ```
- Server akan aktif di `http://localhost:8790` dan sudah memuat contoh kode siap pakai: **`SHOP01`**.

### B. Memasang Plugin di Figma Desktop
File hasil build (`figma-plugin/dist/code.js`) **sudah disertakan langsung di repository**, sehingga tidak wajib menjalankan `npm install`:
1. Buka aplikasi **Figma Desktop**.
2. Buka file desain kamu, lalu klik menu **Plugins** → **Development** → **Import plugin from manifest...**
3. Pilih file [`figma-plugin/manifest.json`](.././figma-plugin/manifest.json) dari folder project ini.
4. Untuk menjalankan plugin: klik kanan di kanvas → **Plugins** → **Development** → **FigtoBlox — Roblox UI Bridge**.
5. *(Opsional)* Setelah mengedit source code/UI/shared motion, jalankan `node figma-plugin/build.mjs` untuk memperbarui `dist/code.js` dan `dist/ui.html`. Manifest memakai kedua hasil build ini. Buka ulang plugin agar source terbaru termuat.

### C. Memasang Plugin di Roblox Studio
File plugin siap pakai ([`dist/FigtoBlox.rbxm`](.././dist/FigtoBlox.rbxm)) **sudah disertakan di repository** (dan di PC ini sudah otomatis terpasang di `%LOCALAPPDATA%\Roblox\Plugins\FigtoBlox.rbxm`):
- **Cara Cepat di PC Baru:** Jalankan script installer:
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\install-studio-plugin.ps1
  ```
- **Atau Salin Manual:** Copy file [`dist/FigtoBlox.rbxm`](.././dist/FigtoBlox.rbxm) ke folder `%LOCALAPPDATA%\Roblox\Plugins\`.
- Buka **Roblox Studio** → buka tab **Plugins** → klik tombol **FigtoBlox** atau **UI Tools**.
- Saat pertama kali terhubung ke `localhost:8790`, Studio akan meminta izin HTTP untuk `localhost` — klik **Allow**.

### D. Konfigurasi Roblox Open Cloud API Key (Auto-Upload Gambar)

Follow the [English image upload guide and copyable AI prompts](../skills/figtoblox/references/image-uploads.md) to choose User or Group ownership, generate a dedicated key in Creator Hub, fill the local `.env` privately and verify readiness without uploading. The manual **Send to Studio** action can upload artwork when configured. Use Preview for a dry run.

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

- **[RESPONSIVE_ANIMATION_PLAN.md](../docs/RESPONSIVE_ANIMATION_PLAN.md):** Plan Scale/Offset, resource artwork, preview tween Figma dan export animasi Roblox; mencatat checkpoint draft sizing dan tahapan verifikasi.

- **[FigtoBlox Bridge](../docs/MCP_CONNECTOR.md)** covers local MCP setup, tool discovery, the [skill catalog](../skills/README.md) and connection checks.
- **[MCP_VERIFICATION.md](../docs/MCP_VERIFICATION.md):** Hasil tes otomatis, import/reimport live, custom script preservation dan batas pengujian.
- **[FIGBLOX_FRAMEWISP_COMPARISON.md](../docs/FIGBLOX_FRAMEWISP_COMPARISON.md):** Kelebihan/kekurangan kedua produk, arah gabungan FigtoBlox dan batas implementasi aktual.

- **[FIGMA_ROBLOX_PRIVATE_PLUGIN_PLAN.md](../docs/FIGMA_ROBLOX_PRIVATE_PLUGIN_PLAN.md):** Dokumen rencana induk (*master plan*), pembagian prioritas fitur (**P0, P1, P2, P3**), aturan integrasi repo, dan kriteria pengujian (*acceptance criteria*).
- **[REFERENCE_ANALYSIS.md](../docs/REFERENCE_ANALYSIS.md):** Catatan teknis hasil analisis statis terhadap arsitektur plugin referensi (`Framewisp.rbxm`), mencakup struktur JSON Blueprint, rumus kalibrasi font, algoritma rekonsiliasi *Live Sync*, dan konversi *Scale ↔ Offset*.

## 8. MCP untuk Codex & Hermes

`mcp-server/` menghubungkan AI ke exporter FigtoBlox dan importer Studio existing. AI bisa inspect Figma, preview blueprint, kirim ke satu Studio tujuan, dan membaca konfirmasi import. Jalur ini menggunakan plugin **FigtoBlox** (`figma-plugin/manifest.json`); modul **Figma Desktop Bridge** tetap jalur WebSocket terpisah.

```powershell
npm --prefix mcp-server install --ignore-scripts
node figma-plugin/build.mjs
node bridge-local/server.mjs
```

Pasang konfigurasi MCP dan enam skill pada [katalog](../skills/README.md), termasuk `figtoblox-design-system` dan `figtoblox-figma-authoring`, ke Codex/Hermes dengan `scripts/install_mcp.py` menggunakan Python 3.11+ dengan PyYAML. Installer membuat backup dan mempertahankan konfigurasi integrasi lain. Detail instalasi, probe, dan checklist live ada di **[MCP_CONNECTOR.md](../docs/MCP_CONNECTOR.md)**.

Jalankan `npm --prefix mcp-server test` untuk tes otomatis. Tes ini memakai simulasi receiver/Plugin API; screenshot, import live, custom script preservation dan Play perlu diverifikasi terpisah. Status `pending` berarti antre, sedangkan `applied` berarti Studio telah mengirim ACK untuk revisi tersebut.
