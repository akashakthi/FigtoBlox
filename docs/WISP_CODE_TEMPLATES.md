# 💫 WispMotion — Panduan Riset & Library Template Kode Animasi UI Roblox

Dokumen ini berisi rangkuman riset arsitektur **Wisp / Framewisp** dan katalog **Code Template Library** siap pakai untuk animasi UI di Roblox Studio.

---

## 🔬 Bagian 1: Hasil Riset Wisp Library (Framewisp Engine)

### Apa itu Wisp / Framewisp?
**Wisp (Framewisp)** adalah framework motion UI dan *micro-interaction* tercanggih di Roblox Studio (awalnya dianalisis dari `Framewisp.rbxm` v4.6 berukuran 15.000+ baris Luau). Berbeda dari TweenService biasa yang kaku dan rawan konflik properti, Wisp didesain khusus memecahkan masalah struktural engine Roblox.

### ⚠️ Masalah Utama TweenService Biasa vs Solusi Wisp
| Masalah Roblox Engine | Akibat Tanpa Wisp | Solusi Arsitektur Wisp |
|---|---|---|
| **Limit 1 `UIScale` per Objek** | Jika efek hover membesarkan `UIScale.Scale = 1.1` sementara efek denyut idle mengubahnya ke `1.05`, kedua script balapan (*race condition*) dan memicu getaran (*jitter*). | **Multi-Channel Composition (`ChannelComposer`)**: Satu `FW_Scale` menampung child `NumberValue` independen (`k_pop`, `k_hover`, `k_juice`). Skala akhir = hasil kali semua channel (`product *= ch.Value`). |
| **Konflik Auto-Layout (`UIListLayout`, `UIGridLayout`)** | Menggeser posisi tombol (*lift/shake/magnet*) di dalam list/grid membuat urutan grid melompat atau posisi ditimpa paksa oleh engine. | **Layout Slot Isolation (`LayoutSlot`)**: Elemen dibungkus container transparan (`_MotionSlot`). Grid mengunci slot, sementara elemen di dalamnya bebas bergerak di koordinat lokal `(0.5, 0.5)`. |
| **Lag GC di Perangkat Mobile** | Pembuatan dan penghapusan puluhan instance partikel bintang/klik setiap detik memicu lonjakan memori dan frame drop. | **Zero-Allocation Particle Recycler (`ParticlePool`)**: Menggunakan array pool tetap (`MAX_LIVE = 240`) tanpa memanggil `Instance.new()` berulang kali. |
| **Kursor Magnet Kaku** | Lerp biasa terasa linier dan robotik. | **Fisika Pegas Harmonik Teredam (`SpringMath`)**: Solver semi-implicit Euler ($K=260, C=14$) yang meniru elastisitas magnet nyata. |
| **Teks Typewriter Rusak** | `string.sub` memotong tag RichText (seperti `<font color="...">`), membuat teks glitch atau melompat. | **Native Graphemes**: Memanfaatkan `MaxVisibleGraphemes` native engine Roblox; RichText dan layout tetap 100% utuh. |

---

## 🛠️ Bagian 2: Pemasangan Library di Roblox Studio

1. Salin folder `wisp-motion` ke dalam `ReplicatedStorage` (atau tempatkan di shared client folder).
2. Di dalam `LocalScript` UI:

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WispMotion = require(ReplicatedStorage.WispMotion)
local Templates = WispMotion.Templates
```

---

## 📋 Bagian 3: Katalog Code Templates Siap Pakai

### Template 1: Juicy Button (Tactical Feedback + Burst)
Tombol interaktif dengan respon hover naik (-6px), miring (-4°), modulasi warna gambar (dimming), dan partikel ledakan radial saat diklik.

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WispMotion = require(ReplicatedStorage.WispMotion)

local myButton = script.Parent:WaitForChild("PlayButton")

-- Cara Cepat via Template Recipe:
WispMotion.Templates.JuicyButton(myButton, {
    liftPx = 6,                      -- Terangkat saat hover (pixel)
    turnDeg = -4,                    -- Kemiringan saat hover (derajat)
    hoverDim = 0.85,                 -- Modulasi kecerahan hover (85%)
    pressDim = 0.65,                 -- Modulasi kecerahan klik (65%)
    burstCount = 14,                 -- Jumlah partikel bintang/lingkaran
    burstDist = 45,                  -- Jarak lontaran partikel
    burstColor = Color3.fromRGB(255, 230, 100),
    enableMagnet = true,             -- Aktifkan tarikan magnet kursor
    magnetPull = 0.35,
    magnetRadius = 65,
})
```

---

### Template 2: Modal Window Heavyweight Entrance (Gravity Drop + Squash)
Jendela dialog/modal yang jatuh dengan percepatan gravitasi, benturan tanah gepeng (*impact squash*), pantulan elastis (*rebound*), dan suara landing otomatis.

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WispMotion = require(ReplicatedStorage.WispMotion)

local modalFrame = script.Parent:WaitForChild("InventoryModal")
local darkOverlay = script.Parent:WaitForChild("Backdrop")

local modal = WispMotion.Templates.ModalWindow(modalFrame, {
    heightPx = 220,                  -- Ketinggian awal jatuh
    duration = 0.65,                 -- Durasi jatuh
    bounce = 15,                     -- 15% elastisitas pantulan
    squash = 12,                     -- 12% gepeng vertikal saat membentur dasar
    overlay = darkOverlay,           -- Frame gelap latar belakang
    soundImpactId = 9114223175,      -- Sound asset ID benturan tanah
})

-- Buka modal:
modal.Open()

-- Tutup modal dengan animasi keluar yang snappy:
script.Parent.CloseBtn.Activated:Connect(function()
    modal.Close(function()
        print("Modal berhasil ditutup!")
    end)
end)
```

---

### Template 3: Holographic 3D Perspective Card (Kartu 3D Interaktif)
Memproyeksikan kartu UI 2D ke ruang kamera 3D asli menggunakan SurfaceGui AlwaysOnTop, mengikuti gerakan kursor secara dinamis, dipadu dengan sapuan kilau (*shiny sweep*).

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WispMotion = require(ReplicatedStorage.WispMotion)

local heroCard = script.Parent:WaitForChild("CharacterCard")

local detachCard = WispMotion.Templates.HolographicCard3D(heroCard, {
    maxTilt = 10,                    -- Maksimal sudut kemiringan (derajat)
    dist = 2.2,                      -- Jarak proyeksi dari kamera (studs)
    smooth = 12,                     -- Kehalusan pergerakan pegas
    enableShine = true,              -- Sapuan kilau diagonal specular
    enableBreathing = true,          -- Denyut napas halus idle
})

-- Saat kartu tidak lagi digunakan:
-- detachCard()
```

---

### Template 4: Staggered Cascading Grid (Slot Inventory / Toko)
Aman untuk item di dalam `UIGridLayout` atau `UIListLayout` berkat isolasi `LayoutSlot`. Setiap item muncul berurutan secara dinamis.

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WispMotion = require(ReplicatedStorage.WispMotion)

local itemContainer = script.Parent:WaitForChild("ShopItemGrid")

-- Munculkan seluruh item di grid dengan transisi berurutan (cascade):
WispMotion.Templates.StaggeredGrid(itemContainer, {
    gapMs = 50,                      -- Delay jeda antar slot (milidetik)
    duration = 0.35,                 -- Durasi pop masing-masing kartu
    enableHoverFX = true,            -- Aktifkan micro-hover pada tombol item
})
```

---

### Template 5: Announcement Banner (Damped Pendulum Swing)
Banner notifikasi event atau pengumuman yang berayun seperti papan gantung dengan osilasi harmonik teredam.

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WispMotion = require(ReplicatedStorage.WispMotion)

local banner = script.Parent:WaitForChild("EventBanner")

WispMotion.Templates.AnnouncementBanner(banner, {
    duration = 1.4,                  -- Durasi ayunan hingga tenang
    amplitudeDeg = 24,               -- Sudut simpangan awal ayunan
    oscillations = 4,                -- Jumlah gelombang bolak-balik
    enableGlow = true,               -- Efek glow bernapas pada border
})
```

---

### Template 6: Unicode-Safe RichText Dialogue Typewriter
Teks narasi atau dialog RPG yang mengetik huruf per huruf dengan mulus tanpa memotong markup HTML/RichText.

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WispMotion = require(ReplicatedStorage.WispMotion)

local dialogueLabel = script.Parent:WaitForChild("DialogueText")
dialogueLabel.Text = "Halo <font color=\"#FFD700\"><b>Petualang!</b></font> Siapkah kamu menjelajah dungeon?"

WispMotion.Templates.DialogueTypewriter(dialogueLabel, {
    rate = 35,                       -- Karakter/grapheme per detik
    delay = 0.2,                     -- Jeda sebelum mulai
    soundBeepId = 9114223175,        -- Sound blip per ketikan
    onComplete = function()
        print("Teks dialog selesai diketik!")
    end,
})
```

---

### Template 7: Reward / Gacha Celebration Pop
Animasi selebrasi reward saat pemain membuka peti atau klaim hadiah: icon membesar tajam, aura matahari berputar, dan semburan bintang keemasan.

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WispMotion = require(ReplicatedStorage.WispMotion)

local rewardIcon = script.Parent:WaitForChild("RewardIcon")
local sunRays = script.Parent:WaitForChild("RaysBackground")

WispMotion.Templates.RewardCelebration(rewardIcon, {
    starCount = 24,                  -- Jumlah bintang emas terpancar
    raysSpeed = 35,                  -- Kecepatan putaran background rays
    raysAura = sunRays,              -- Objek aura matahari
})
```

---

### Template 8: Dynamic Energy / Health Bar (Low Warning + Flow)
Health / Mana bar dengan aliran gradien konstan dan otomatis berdenyut waspada saat nilai HP kritis.

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WispMotion = require(ReplicatedStorage.WispMotion)

local hpFill = script.Parent:WaitForChild("HPBarFill")

local barController = WispMotion.Templates.EnergyHealthBar(hpFill, {
    lowThreshold = 0.25,             -- Berdenyut jika HP <= 25%
    pulseAmp = 0.08,
    flowSpeed = 60,                  -- Kecepatan aliran gradien
})

-- Update sewaktu-waktu saat darah pemain berkurang:
barController.SetPercent(0.18) -- Otomatis mulai berdenyut merah/waspada!
```

---

### Template 9: Auto-Binding Deklaratif (Figma / FigtoBlox Mode)
Cukup panggil satu baris ini di root ScreenGui; seluruh elemen yang memiliki atribut Figma akan langsung bergerak otomatis tanpa perlu script tambahan!

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WispMotion = require(ReplicatedStorage.WispMotion)

-- Satu baris untuk mengaktifkan seluruh animasi di ScreenGui:
WispMotion.bind(script.Parent)
```
