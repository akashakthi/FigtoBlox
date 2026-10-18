# Master Plan & Copy-Paste Prompt: Unified "Turtle Turbo Pop" UI (`TurtleRace`)

> **Scope Pengerjaan & Status Figma:**
> - **Ada di Figma (`02 Screens & Responsive QA`):**
>   - **Daily Tasks (`DAILY TASKS`):** Sudah ada di Figma pada baris `y = 9620` (`Tasks / Improved / 1440×900` s/d `360×640`, Node ID `14:11997..14:12456`).
>   - **Settings (`SETTINGS`):** Sudah ada di Figma pada baris `y = 13420` (`Settings / Improved / 1440×900` s/d `360×640`, Node ID `14:13413..14:14081`).
>   - **Daily Login Rewards (`Rewards / *`):** Baris `y = 11520` (`14:12507..14:13316`).
>   - **Turtle Race Prep (`RacePrep / *`):** Baris `y = 15320` (`14:14156..14:15973`).
>   - **Upgrade (`Merger / *`), Sell (`Sell / *`), Store (`Store / *`):** Baris `y = 2020..5820`.
> - **DIKECUALIKAN DARI PLAN & PROMPT (`DO NOT TOUCH`):**
>   - ❌ **Training UI (`TRAINING · AQUATIC`)** — Dipegang oleh rekan tim (desain di Figma `14:17795..14:18649` hanya sebagai referensi visual).

---

## 📋 Copy-Paste Prompt (Langsung Paste ke Agent Workspace `TurtleRace`)

Salin seluruh blok di bawah ini dan kirimkan ke chat AI Agent di workspace **TurtleRace** (`D:\Axentive\Tools\TurtleRace`):

````text
Tolong seragamkan seluruh Modal UI di project Roblox `TurtleRace` ke artstyle **"Turtle Turbo Pop — Clean Hierarchy + 3D Glossy Buttons + Store-Style Rarity Cards"** sesuai spesifikasi di bawah ini.

⚠️ ATURAN SCOPE PENTING:
JANGAN UBAH / JANGAN SENTUH kode UI **Training (`TRAINING · AQUATIC`)** karena sedang dikerjakan oleh rekan tim.
Fokuskan perubahan HANYA pada modal berikut:
1. **Daily Tasks (`DAILY TASKS`)**
2. **Settings (`SETTINGS`)**
3. **Daily Login Rewards (`DAILY LOGIN REWARDS`)**
4. **Turtle Race Prep (`TURTLE RACE` / `RacePrep`)**
5. **Upgrade Turtle (`Merger`) & Sell (`Sell`)**
6. **Store (`STORE` / `EGG SHOP`)**

---

### A. STANDAR GLOBAL MODAL CHROME & KONTRAK KONTRAS TEKS

1. **Modal Chrome Seragam (Semua Pop-Up Modal termasuk `DAILY TASKS` & `SETTINGS`):**
   - **Outer Shell:** `BackgroundColor3 = Color3.fromHex("#B5E0F5")` (atau `UIGradient` `#C4EAFF -> #82C8F0`), `UICorner = 24px` (Compact `18px`), `UIStroke = 3px Color3.fromHex("#142E47")` (Deep Navy). **TANPA** 3D bottom lip tebal di bawah modal.
   - **Header Bar (WAJIB Seragam di Semua Modal, termasuk `SETTINGS` yang sebelumnya pucat):**
     - `BackgroundColor3 = Color3.fromHex("#0F65B8")` (Royal Blue) atau `UIGradient` vertikal `#2492F2 -> #0F65B8`, `UICorner = 16px`, `UIStroke = 2px Color3.fromHex("#142E47")`.
     - **Judul Modal (`DAILY TASKS`, `SETTINGS`, `DAILY LOGIN REWARDS`, `TURTLE RACE`, `UPGRADE TURTLE`, `STORE`):** `Font = Enum.Font.FredokaOne`, `TextColor3 = Color3.fromHex("#FFFFFF")`, `TextStrokeColor3 = Color3.fromHex("#142E47")`, `TextStrokeTransparency = 0`.
     - **Tombol Close (`X`) di Kanan Atas Header:**
       - Gunakan konstruksi **3D Glossy Jelly Button** warna Ruby-Crimson (`Top = "#FF6B7A"`, `Mid = "#E6223B"`, `Bottom = "#A80B22"`, `Lip = "#7A0618"`, `Edge = "#FFC2C8"`), `UIStroke = 2.5px #142E47`.
       - **WAJIB** memiliki `TextLabel` **`"X"`** putih tebal (`TextColor3 = #FFFFFF`, `Font = Enum.Font.FredokaOne`, `TextStrokeColor3 = #142E47`, `TextStrokeTransparency = 0`, `ZIndex` di atas `GlossCap`) — perbaiki bug tombol Close di `DAILY TASKS` yang sebelumnya polos tanpa huruf `"X"`.
   - **Inner Content Well:** `BackgroundColor3 = Color3.fromHex("#EBF7FC")`, `UICorner = 18px`, `UIStroke = 1.5px Color3.fromHex("#8CC2E8")`.

2. **Aturan Tegas 3D Jelly Lip vs Clean Flat Container:**
   - **HANYA elemen interaktif yang boleh memakai 3D Raised Bottom Lip (`apply3DJellySurface`):** Tombol aksi (`CLAIM`, `CLAIMED`, `REDEEM`, `START RACE`, `MERGE`, `BUY`), Toggle (`ON` / `OFF`), Tab Header, dan Filter Pills (`Rarity` & `Affinity`).
   - **Container / Row Card / Banner Info (`TaskRow`, `SettingRow`, `TeamSlot`, `SummaryBanner`) WAJIB Clean Flat:**
     - Gunakan surface bersih `BackgroundColor3 = Color3.fromHex("#F4FAFF")` (atau `#FFFFFF`), `UICorner = 14px`, `UIStroke = 1.5px Color3.fromHex("#8CC2E8")` (atau `#142E47` `2px` untuk kartu utama).
     - Hapus semua kotak dalam kotak (*nested sub-frames*) yang membuat UI terlihat ramai/kotak-kotak.

3. **Kontrak Kontras Teks (Anti Teks Tenggelam):**
   - **Di atas kartu gelap/bergradasi & tombol 3D:** Teks utama wajib Putih `#FFFFFF` dan teks stat/highlight (`SPD · STA`, harga koin) wajib Kuning Emas Terang `#FFF6B8` / `#FFE44D` dengan `TextStrokeColor3 = Color3.fromHex("#142E47")` dan `TextStrokeTransparency = 0`.
   - **Di atas panel terang (`#F4FAFF` / `#EBF7FC`):** Teks judul memakai Putih `#FFFFFF` + `UIStroke #142E47` (`1.5px`–`2px`) atau Deep Navy `#142E47` tanpa stroke putih pucat; teks deskripsi memakai Deep Navy `#142E47` atau `#1E466E` (jangan gunakan biru muda pucat di atas background putih/biru muda).

---

### B. HELPER LUAU STANDAR (`apply3DJellySurface` & `applyStoreCardSurface`)

Gunakan token warna dan helper berikut:

```luau
local TR_OUTLINE = Color3.fromHex("#142E47")

local TR_BUTTON_TONES = {
	Green   = { Top = "#88FF2E", Mid = "#2BD130", Bottom = "#109424", Lip = "#096116", Edge = "#DCFF9E" }, -- CLAIM / ON / START
	Azure   = { Top = "#5CE6FF", Mid = "#1988F5", Bottom = "#0A52B8", Lip = "#063580", Edge = "#C2F8FF" }, -- REDEEM / ACTIVE PILL / EQUIPPED
	Gold    = { Top = "#FFE44D", Mid = "#FFA600", Bottom = "#D46200", Lip = "#8F3D00", Edge = "#FFF7AD" }, -- LEGENDARY / COIN CTA
	Violet  = { Top = "#DF80FF", Mid = "#9830F5", Bottom = "#5E12B8", Lip = "#3B087A", Edge = "#F5D6FF" }, -- EPIC
	Crimson = { Top = "#FF6B7A", Mid = "#E6223B", Bottom = "#A80B22", Lip = "#7A0618", Edge = "#FFC2C8" }, -- CLOSE (X) / OFF
	Slate   = { Top = "#99B8D6", Mid = "#6889AB", Bottom = "#496582", Lip = "#2F455C", Edge = "#C8E2FA" }, -- CLAIMED / LOCKED / INACTIVE
}

local TR_RARITY_CARD_GRADIENTS = {
	Legendary = { Top = "#FFE159", Mid = "#FF9914", Bottom = "#BD5200", Stroke = "#142E47", InnerEdge = "#FFF5B8" },
	Epic      = { Top = "#D97AFF", Mid = "#8C2BF2", Bottom = "#4A128C", Stroke = "#142E47", InnerEdge = "#F2CCFF" },
	Rare      = { Top = "#52E0FF", Mid = "#1787EB", Bottom = "#0B468C", Stroke = "#142E47", InnerEdge = "#C4F5FF" },
	Common    = { Top = "#80E6B8", Mid = "#29A37A", Bottom = "#125E46", Stroke = "#142E47", InnerEdge = "#C8FFEA" },
}
```

---

### C. SPESIFIKASI PER SCREEN (TERMASUK DAILY TASKS & SETTINGS)

#### 1. `DAILY TASKS` (`TasksScreen` / `DailyTasksModal`)
Sesuaikan dengan layout kartu horizontal yang sudah ada di Roblox Studio namun upgrade penuh ke artstyle baru:
- **Header Bar (`#0F65B8` Royal Blue):**
  - Kiri: Judul **`DAILY TASKS`** (`FredokaOne`, `#FFFFFF` + stroke `#142E47` `2px`) dan di bawahnya subtitle **`RESET 06:17:47`** (`#B8E8FF` / `#FFFFFF` dengan stroke tipis `#142E47`).
  - Kanan Header (sebelah kiri tombol Close): Badge kapsul **`3 / 3 COMPLETED`** (`BackgroundColor3 = #0A4585`, `UICorner = 999px`, `UIStroke = 1.5px #5CE6FF`, teks `#FFFFFF` bold).
  - Kanan Pojok: Tombol Close 3D Crimson dengan teks **`"X"`** putih ber-stroke `#142E47` (wajib terlihat jelas!).
- **Daftar Kartu Misi (`TaskRow` — 3 baris vertikal):**
  - **Container Kartu:** Clean flat surface (`#F4FAFF` untuk misi biasa, `#FFFDF0` untuk misi yang siap di-claim), `UICorner = 16px`, `UIStroke = 2px #142E47` (tanpa 3D bottom lip pada kartu).
  - **Kiri (`IconPod` `56×56`):** Squircle `UICorner = 14px` dengan gradasi Azure (`#52E0FF -> #1787EB`) + `UIStroke = 2px #142E47`, menampilkan icon piala/keranjang/petir di tengah.
  - **Tengah-Atas:**
    - Judul Misi (`Win 3 Races`, `Buy 2 Eggs`, `Travel 500 Studs`): `Font = Enum.Font.FredokaOne`, Putih `#FFFFFF` dengan `UIStroke = 2px #142E47` (atau `#142E47` solid ukuran `18px`).
    - Deskripsi (`Finish in 1st place 3 times`, dll.): `Font = Enum.Font.GothamBold`, warna `#2B547E` (kontras jelas di atas `#F4FAFF`).
    - **Reward Pill (`+500`, `+600`, `+350`) di kanan judul:** Kapsul kuning emas (`#FFF0A6`, `UIStroke = 1.5px #D48800`), icon koin + teks `#142E47` / `#FFFFFF` ber-stroke `#142E47`.
  - **Tengah-Bawah (`ProgressBar`):**
    - Track: `#CBE6F7`, `UICorner = 999px`, `UIStroke = 1.5px #142E47`, tinggi `16px`.
    - Fill: Gradasi hijau cerah `#78F52C -> #1DB92C` (saat penuh) atau biru `#47D4FF -> #1482EB` (saat progres), dengan label **`3/3`**, **`2/2`**, **`500/500`** (`FredokaOne`, `#FFFFFF` + stroke `#142E47`) tepat di tengah bar.
  - **Kanan (`ActionButton` `118×44`):**
    - Jika bisa diklaim (`CLAIM!`): `apply3DJellySurface(btn, "Green", 12, 5)`.
    - Jika sudah selesai (`CLAIMED`): `apply3DJellySurface(btn, "Slate", 12, 4)` dengan teks `"CLAIMED"` putih ber-stroke `#142E47`.
    - Jika belum selesai: `apply3DJellySurface(btn, "Azure", 12, 4)` dengan teks `"IN PROGRESS"` / `"1 / 2"`.

#### 2. `SETTINGS` (`SettingsScreen` / `SettingsModal`)
Upgrade tampilan `SETTINGS` agar 100% seragam dengan modal lainnya (tidak pucat):
- **Header Bar (`#0F65B8` Royal Blue):**
  - Ubah header `SETTINGS` yang tadinya biru muda pucat menjadi **Royal Blue `#0F65B8`** (`UIGradient` `#2492F2 -> #0F65B8`) + `UIStroke = 2px #142E47`.
  - Judul **`SETTINGS`** di kiri: `Font = Enum.Font.FredokaOne`, Putih `#FFFFFF` + `UIStroke = 2px #142E47`.
  - Tombol Close **`"X"`** di kanan: 3D Crimson (`apply3DJellySurface(closeBtn, "Crimson", 14, 4)`) + huruf `"X"` putih ber-stroke `#142E47`.
- **Setting Rows (`Music`, `Sound Effects`, `Visual Effects`, `Reduced Motion`, `Low Detail`):**
  - Setiap baris dibungkus **Clean Flat Card** (`BackgroundColor3 = #F4FAFF`, `UICorner = 14px`, `UIStroke = 1.5px #8CC2E8`, tinggi `56px` untuk row slider, `48px` untuk row toggle).
  - **Label Nama Setting (`Music`, `Sound Effects`, dll.):** `Font = Enum.Font.FredokaOne`, warna Putih `#FFFFFF` dengan `UIStroke = 1.8px #142E47` (atau `#142E47` bold bersih), dan angka persentase **`70%` / `80%`** di kanan atas slider dengan warna `#0F65B8` / `#142E47` bold.
  - **Slider (`Music` & `Sound Effects`):**
    - Track: `#CFE8F7`, `UICorner = 999px`, `UIStroke = 1.5px #142E47`, tinggi `12px`.
    - Fill: Gradasi Azure `#5CE6FF -> #1988F5`.
    - Knob (`22×22`): Bulat `#FFFFFF` dengan `UIStroke = 2.5px #142E47` agar mudah terlihat dan di-drag di mobile/desktop.
  - **Tombol Toggle `ON` / `OFF` (`76×36` di sisi kanan setiap baris):**
    - Saat **`ON`**: Gunakan `apply3DJellySurface(toggleBtn, "Green", 10, 4)` (`#88FF2E -> #2BD130 -> #109424`), teks `"ON"` putih `#FFFFFF` + stroke `#142E47`.
    - Saat **`OFF`**: Gunakan `apply3DJellySurface(toggleBtn, "Crimson", 10, 4)` (`#FF6B7A -> #E6223B -> #A80B22`), teks `"OFF"` putih `#FFFFFF` + stroke `#142E47`.
- **Footer Code Redemption (`Enter code` + `REDEEM`):**
  - `TextBox` (`Enter code`): `BackgroundColor3 = #FFFFFF`, `UICorner = 12px`, `UIStroke = 2px #142E47`, `PlaceholderColor3 = #6889AB`, `TextColor3 = #142E47`, `Font = Enum.Font.GothamBold`.
  - Tombol **`REDEEM`**: Gunakan `apply3DJellySurface(redeemBtn, "Azure", 12, 5)` (`#5CE6FF -> #1988F5 -> #0A52B8`), teks `"REDEEM"` `FredokaOne` `#FFFFFF` + stroke `#142E47`.

#### 3. `DAILY LOGIN REWARDS` (`DailyRewardsScreen`)
- **Clean Layout Tanpa Kotak Dalam Kotak:** Hapus sub-frame di dalam kartu `Day 1..Day 7`. Setiap kartu hanya berisi:
  1. Label `DAY 1`..`DAY 7` di atas (`#FFFFFF` + stroke `#142E47`).
  2. Icon hadiah tepat di tengah.
  3. Teks jumlah hadiah (`+250 Coins`, `+20 Pearls`, dst. `#FFF6B8` + stroke `#142E47`).
  4. Tombol aksi 3D di bawah (`CLAIMED` Slate / `CLAIM!` Green / `LOCKED` Slate).
- **Wajib Pertahankan Gradasi Vertikal Per-Day (Progressive Value Feel):**
  - `Day 1`: `#52E0FF -> #1787EB -> #0B468C` (Sky Azure)
  - `Day 2`: `#47F0D2 -> #12A89D -> #085A5C` (Aqua Teal)
  - `Day 3`: `#80FF72 -> #24B84E -> #0D6B2A` (Emerald Mint)
  - `Day 4`: `#B28DFF -> #6B32EB -> #37128C` (Royal Amethyst)
  - `Day 5`: `#FF85E4 -> #D926A9 -> #7A0E5E` (Sunset Magenta)
  - `Day 6`: `#FFAE42 -> #EB5E0E -> #8C2B05` (Coral Flame)
  - `Day 7 (Grand Prize)`: `#FFE866 -> #FF9E0F -> #B84A00` (Sunburst Legendary Gold) + `UIStroke` emas.

#### 4. `TURTLE RACE PREP` (`RacePrep`), `UPGRADE TURTLE` (`Merger`), & `SELL` (`Sell`)
- **2 Baris Filter Berurutan di Atas Grid Kura-Kura:**
  1. **Baris 1 (Paling Atas — Rarity Filter):** `★ RARITY: TOP`, `Legendary`, `Epic`, `Rare`, `All` (3D Jelly Pills).
  2. **Baris 2 (Di Bawah Rarity — Affinity Filter):** `All Affinity`, `Aquatic`, `Semi Aquatic`, `Land` (3D Jelly Pills).
- **Sorting Default:** Selalu urutkan kartu kura-kura dari Rarity tertinggi ke terendah (`Legendary` → `Epic` → `Rare` → `Common`).
- **Kartu Kura-Kura Seragam dengan Store (`TR/Card/StoreOutcome`):**
  - Gunakan `TR_RARITY_CARD_GRADIENTS[rarity]` + `UIStroke = 2px #142E47`.
  - Di dalamnya terdapat **`Artwork well`** (`#0A1F38`, `BackgroundTransparency = 0.25`, `UICorner = 12px`, `UIStroke = 1.5px #5CE6FF`) dan posisikan `ImageLabel` kura-kura tepat di tengah (`AnchorPoint = Vector2.new(0.5, 0.5)`, `Position = UDim2.fromScale(0.5, 0.54)`).
  - Teks `SPD XX · STA XX` wajib memakai `#FFF6B8` dengan `UIStroke #142E47` agar tidak pernah tenggelam.
- **Responsive Mobile & Tablet (`RacePrep`):**
  - Desktop/Tablet Landscape: Split 2 kolom (Kiri: 3 slot estafet `1ST TURTLE`, `2ND TURTLE`, `3RD TURTLE` + tombol 3D hijau `START RACE!`; Kanan: 2 baris filter + grid kartu kura-kura).
  - Mobile Portrait: Stack vertikal (Atas: 3 slot estafet horizontal; Bawah: 2 baris filter + scrolling grid kartu; Footer: tombol `START RACE!`).

Pastikan semua nama Instance, BindableEvent, sinyal klik, dan fungsi publik tetap kompatibel 100% tanpa breaking changes.
````
