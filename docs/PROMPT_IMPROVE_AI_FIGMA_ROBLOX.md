# 🧠 Panduan & Master Prompt AI: Dual-Bridge Figma & Roblox Studio ("Turtle Turbo Pop")

Dokumen ini adalah **sistem panduan operasional (System Prompt & Best Practices)** untuk AI Agent (Antigravity, Codex, Claude, Cursor, ChatGPT, dll.) agar dapat bekerja secara optimal, konsisten, dan bebas regresi saat mendesain UI di **Figma** serta mengimplementasikannya ke **Roblox Studio (Luau)**.

---

## 🌟 1. Filosofi Desain: "Turtle Turbo Pop" Artstyle

Agar visual game terlihat seperti game casual tier-1 (Supercell / Pet Simulator 99 / Toon Simulator), AI wajib mematuhi 4 pilar visual berikut:

### A. Aturan 3D Raised Jelly vs Clean Flat Container (Golden Rule)
- **HANYA Elemen Interaktif yang Memakai 3D Raised Bottom Lip (`apply3DJellySurface`):**
  - Tombol aksi (`CLAIM`, `START RACE!`, `BUY`, `REDEEM`, `MERGE`).
  - Tombol toggle (`ON` [Hijau] / `OFF` [Merah]).
  - Tab switcher dan Filter Pills (`Rarity` & `Affinity`).
- **Container / Panel / Kartu WAJIB Clean Flat:**
  - Panel modal (`#B5E0F5` outer shell, `#EBF7FC` inner well).
  - Kartu baris (`TaskRow`, `SettingRow`, `TeamSlot` memakai surface `#F4FAFF` atau `#FFFFFF`).
  - **HINDARI KOTAK DALAM KOTAK (*Nested Sub-Frames*):** Jangan membuat sub-frame berulang di dalam kartu. Cukup 1 kartu flat bersih dibungkus border `#142E47` atau `#8CC2E8`.
  - Kartu Kura-Kura (`TR/Card/StoreOutcome`) dan Kartu Login Harian (`Rewards`) menggunakan **gradasi vertikal kaya sesuai Rarity/Hari**, bukan flat abu-abu.

### B. Kontrak Kontras Teks (Anti Teks Tenggelam)
- **Di atas background gelap / gradasi warna / tombol 3D:**
  - Teks judul: Putih pekat `#FFFFFF` dengan `UIStroke` Deep Navy `#142E47` (`2px`–`2.5px`), `TextStrokeTransparency = 0`.
  - Teks stat & nilai (`SPD 45`, `STA 80`, `+500 Coins`): Kuning Emas Terang `#FFF6B8` / `#FFE44D` dengan `UIStroke` `#142E47`.
- **Di atas background terang (`#F4FAFF` / `#EBF7FC`):**
  - Judul: Putih `#FFFFFF` dengan stroke `#142E47` tebal, atau Deep Navy `#142E47` solid.
  - Deskripsi / Subtitle: Deep Navy `#142E47` atau Navy Slate `#2B547E`. **JANGAN PERNAH** menggunakan warna biru muda pucat atau abu-abu pudar di atas background putih/terang.

### C. Standar Modal Chrome & Tombol Close ("X")
- **Header Bar Selalu Royal Blue `#0F65B8`:**
  - Seluruh modal (`DAILY TASKS`, `SETTINGS`, `DAILY REWARDS`, `TURTLE RACE`, `STORE`) wajib memiliki header bar Royal Blue (`#2492F2 -> #0F65B8`) dengan stroke `#142E47`.
  - Jangan biarkan ada modal dengan header pucat atau abu-abu.
- **Tombol Close ("X") 3D Ruby-Crimson:**
  - Berbentuk squircle 3D Jelly (`#FF6B7A -> #E6223B -> #A80B22` + lip `#7A0618`) dengan stroke `#142E47`.
  - **WAJIB ada huruf `"X"` putih tebal (`Font = Enum.Font.FredokaOne`, stroke `#142E47`) tepat di tengahnya!** Jangan pernah meninggalkan tombol Close hanya berupa lingkaran merah polos tanpa icon `"X"`.

---

## 🛠️ 2. Workflow Dual-Bridge: Kapan Pakai Bridge Mana?

Repository ini mengintegrasikan dua jembatan (bridge):

```
                        ┌───────────────────────────────┐
                        │          FIGMA DESKTOP        │
                        └───────┬───────────────┬───────┘
                                │               │
        [Figma Desktop Bridge]  │               │  [FigtoBlox Plugin]
        WebSocket :9223-9232    │               │  HTTP REST :8790
                                ▼               ▼
                    ┌──────────────────┐ ┌──────────────────┐
                    │ figma-console    │ │ bridge-local     │
                    │ MCP / AI Agent   │ │ Express Server   │
                    └────────┬─────────┘ └────────┬─────────┘
                             │                    │
                             ▼                    ▼
                    ┌──────────────────┐ ┌──────────────────┐
                    │  AI Canvas Edit  │ │  Roblox Studio   │
                    │  & Live Inspect  │ │  Plugin Exporter │
                    └──────────────────┘ └──────────────────┘
```

### Jembatan 1: Figma Desktop Bridge (`figma-desktop-bridge/`)
- **Tujuan:** Manipulasi langsung layer kanvas Figma melalui script JavaScript / Plugin API via MCP.
- **Gunakan Saat:**
  - Ingin membaca struktur frame, koordinat, warna, Auto Layout, atau teks yang ada di Figma.
  - Ingin membuat varian baru, menambah filter baris (`AffinityFilterRow`), merapikan spacing, atau menggeser elemen.
  - Mengambil screenshot langsung dari kanvas untuk review visual (`figma_capture_screenshot`).
- **Tips Penting:**
  - Selalu sertakan `figma.currentPage.selection = [];` di awal script batch agar plugin tidak mengekspor preview besar yang memperlambat respon.
  - Jangan gunakan `figma.closePlugin()` di dalam script eksekusi.

### Jembatan 2: FigtoBlox Bridge (`figma-plugin/` + `bridge-local/` + `studio-plugin/`)
- **Tujuan:** Mengonversi desain Figma yang sudah matang menjadi instance GUI Roblox Studio asli.
- **Gunakan Saat:**
  - Export satu frame atau multi-resolusi ke Roblox Studio.
  - Menjalankan server bridge lokal: `node bridge-local/server.mjs` (port `8790`).
  - Mengunggah asset gambar ke Roblox Open Cloud.
  - Mengimplementasikan helper Luau (`apply3DJellySurface`, `applyStoreCardSurface`) ke kode game Roblox.

---

## ⚠️ 3. Checklist Anti-Regresi AI (Wajib Dicek Sebelum Selesai)

Sebelum AI menyatakan tugasnya selesai, AI wajib memverifikasi poin-poin berikut:

1. **Periksa Scope & Batasan User:**
   - Jika ada komponen yang **dipegang rekan tim** (contoh: UI `Training` / `TRAINING · AQUATIC`), **JANGAN PERNAH** mengubah kodenya di Roblox Studio! Biarkan hanya sebagai referensi visual di Figma.
2. **Aturan ZIndex di Luau Roblox:**
   - Karena fungsi helper `apply3DJellySurface` membuat child `InnerRim` (`ZIndex + 1`) dan `GlossCap` (`ZIndex + 2`), **semua konten di dalam tombol (teks, icon koin, simbol plus, dll.) WAJIB diberi `ZIndex = button.ZIndex + 3` atau lebih tinggi**. Jika tidak, teks akan tertutup lapisan kaca gloss!
3. **Kompatibilitas API & Sinyal Roblox:**
   - Semua nama Instance, `BindableEvent`, fungsi publik (`Render`, `Show`, `Hide`, `SetVisible`, `Destroy`), dan handler klik tidak boleh diganti/dihapus agar game logic tidak rusak.
4. **Dukungan Multi-Resolusi (Responsive):**
   - Pastikan layout bekerja baik di:
     - Desktop (`1380×640` / `1440×900`)
     - Tablet (`1024×768`)
     - Mobile Landscape (`667×375` / `844×390`)
     - Mobile Portrait (`360×640` / `390×844`)

---

## 📋 4. Master Prompt Siap Pakai untuk AI

### Template 1: Prompt untuk AI Mengedit/Memoles UI di Figma (via Figma Desktop Bridge)
```text
Gunakan figma-desktop-bridge untuk membaca dan memoles frame Figma "[NAMA_FRAME]" di file Turtle-Race-Design.
Instruksi:
1. Probe koneksi bridge dan pastikan status connected.
2. Sebelum mutasi, periksa struktur layer yang ada (nodeId, AutoLayout, fonts, strokes).
3. Terapkan artstyle "Turtle Turbo Pop":
   - Semua outline luar memakai Deep Navy #142E47.
   - Tombol dan tabs diberi 3D Jelly Cushion (base stroke #142E47 + raised face + 3D bottom lip + gloss cap).
   - Container kartu dibuat clean flat (#F4FAFF) tanpa kotak bertumpuk di dalamnya.
   - Pastikan seluruh teks stat dan label kontras tinggi (#FFFFFF atau #FFF6B8 ber-stroke #142E47).
   - Tombol Close wajib memiliki huruf "X" putih tebal di atas warna Ruby-Crimson.
4. Ambil screenshot preview hasil perubahan dan laporkan perubahannya secara ringkas.
```

### Template 2: Prompt untuk AI Mengimplementasikan UI ke Kode Roblox (Luau)
```text
Implementasikan desain UI "[NAMA_MODAL]" ke dalam file Luau `[PATH_FILE_LUAU]` di project TurtleRace.
Instruksi:
1. Baca spesifikasi lengkap di `docs/UI_UNIFIED_PLAN.md` dan helper di `docs/PROMPT_IMPLEMENT_TOONY_HUD.md`.
2. Gunakan helper `apply3DJellySurface(target, toneKey, cornerRadius, lipHeightPx)` untuk seluruh elemen interaktif (tombol, toggle, filter pill).
3. Pastikan ZIndex seluruh child di dalam tombol di-set ke `target.ZIndex + 3`.
4. Header bar wajib Royal Blue #0F65B8 dengan tombol Close 3D Crimson berhuruf "X" putih ber-stroke #142E47.
5. Pertahankan seluruh instance names, event bindings, dan fungsi publik agar 100% kompatibel tanpa regresi.
6. Verifikasi tampilan di Roblox Studio.
```

### Template 3: Prompt untuk AI Melakukan Quality Audit (QA Pass)
```text
Lakukan audit kualitas visual dan kode pada UI "[NAMA_MODAL]" terhadap standar "Turtle Turbo Pop":
1. Cek kontras teks: Apakah ada teks putih di atas background terang, atau teks biru muda di atas putih?
2. Cek hierarki 3D vs Flat: Apakah ada container/kartu statis yang salah memakai 3D bottom lip? Apakah ada nested boxes yang berlebihan?
3. Cek tombol Close: Apakah tombol Close memiliki huruf "X" putih yang jelas dan kontras?
4. Cek responsivitas: Bagaimana susunan kartu saat layar berubah ke Mobile Portrait (360x640)?
5. Buat ringkasan temuan dan langkah perbaikannya jika ditemukan pelanggaran aturan desain.
```
