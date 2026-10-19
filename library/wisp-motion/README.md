# 💫 WispMotion — Production-Ready UI Animation & Juice Library for Roblox

**WispMotion** adalah library animasi, interaksi fisika, dan efek visual kelas satu untuk antarmuka pengguna (UI) di Roblox Studio, yang diekstraksi dan disempurnakan dari arsitektur *Framewisp*.

---

## ✨ Fitur Unggulan

- 🎯 **Multi-Channel Composition**: Animasi hover, idle pulse, entrance pop, dan click press digabungkan secara matematis tanpa pernah saling menimpa atau memicu *jitter*.
- 🛡️ **Layout Isolation Slots**: Aman digunakan di dalam `UIListLayout` dan `UIGridLayout` tanpa merusak susunan grid atau menyebabkan item lain bergeser.
- ⚡ **Zero-Allocation Particle Recycler**: Partikel ledakan tombol (*burst*) dan bintang (*sparkle*) menggunakan *object pool* tetap sehingga bebas dari *Garbage Collection spikes*.
- 🧲 **Physics Spring Magnet**: Tombol tertarik secara alami ke arah kursor mouse menggunakan kalkulasi pegas harmonik teredam ($K=260, C=14$).
- 📦 **Heavyweight Gravity Drop**: Animasi jatuh realistis dengan percepatan gravitasi, benturan tanah gepeng (*squash*), pantulan elastis (*rebound*), dan pemicu suara otomatis.
- 📐 **True 3D Perspective Projection**: Kartu dan jendela modal diproyeksikan dalam ruang 3D asli mengikuti posisi kursor tanpa *skew 2D* palsu.
- ✍️ **Unicode-Safe Typewriter**: Efek mengetik menggunakan properti native `MaxVisibleGraphemes` tanpa memotong string, menjaga RichText dan stabilitas layout.

---

## 🚀 Cara Pemasangan

Letakkan folder `wisp-motion` di dalam `ReplicatedStorage` (atau `StarterPlayerScripts` untuk client UI).

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WispMotion = require(ReplicatedStorage.WispMotion)
```

---

## 📖 Contoh Penggunaan

### 1. Auto-Binding Deklaratif (Figma / Tag Mode)
Cukup panggil `WispMotion.bind` pada ScreenGui atau Frame induk. Semua atribut Figma (`FigmaPulse`, `FigmaDrop`, `FigmaMagnet`, `FigmaBurst`, `Figma3D`, dll.) akan langsung terhubung secara otomatis:

```lua
local screenGui = script.Parent
WispMotion.bind(screenGui)
```

### 2. Panggilan Programatik Prosedural

#### Ambient Idle (Pulse, Jelly, Shake)
```lua
-- Rhythmic breathing scale
local stopPulse = WispMotion.pulse(myCard, { speed = 1.2, amp = 0.06 })

-- Organic squash and rotational sway
local stopJelly = WispMotion.jelly(shopBadge, { speed = 1.0, amp = 4.0 })

-- Dual prime frequency rumble shake
WispMotion.shake(dangerBanner, { every = 2.5, duration = 0.4, amplitude = 5.0 })
```

#### Fisika Tombol & Interaksi (ButtonFX, Magnet, Burst)
```lua
-- Hover lift, tilt, and image dimming
WispMotion.buttonFX(playButton, { liftPx = 8, turnDeg = -6, hoverDim = 0.85 })

-- Cursor spring attraction
WispMotion.magnet(ctaButton, { pull = 0.4, radius = 80 })

-- Radial particle explosion on click
playButton.Activated:Connect(function()
    WispMotion.burst(playButton, { count = 16, dist = 54, color = Color3.fromRGB(255, 215, 0) })
end)
```

#### Transisi Masuk (Drop, Pop, Swing)
```lua
-- Heavyweight gravity drop with squash and bounce
WispMotion.drop(rewardModal, {
    heightPx = 200,
    duration = 0.65,
    bounce = 15, -- 15% rebound
    squash = 12, -- 12% impact squash
    soundId = 9114223175, -- Sound asset ID
})

-- Damped pendulum swing entrance
WispMotion.swing(announcementBanner, {
    duration = 1.4,
    amplitudeDeg = 24,
    oscillations = 4,
    fromScale = 0.6,
})
```

#### True 3D Perspective Projection
```lua
-- Project card into 3D world space facing camera
local detach3D = WispMotion.card3D(heroCard, {
    maxTilt = 10,  -- Maximum tilt in degrees
    smooth = 12,   -- Follow speed
    dist = 2.2,    -- Camera distance in studs
})
```

#### Unicode Typewriter
```lua
WispMotion.typewriter(dialogueLabel, {
    rate = 35,       -- Graphemes per second
    delay = 0.2,     -- Delay before start
    loop = false,
})
```

---

## 🛠️ Struktur Modul

```text
wisp-motion/
├── init.luau             # Entry point utama & auto-binder
├── ChannelComposer.luau  # Multi-channel UIScale & Rotation composition
├── LayoutSlot.luau       # UILayout isolation slots
├── ParticlePool.luau     # High-performance particle recycler
├── SpringMath.luau       # Solver fisika pegas, drop, swing, bezier
└── Presets/
    ├── Juice.luau        # Pulse, Jelly, Wiggle, Shake, Rays, Glow
    ├── Entrances.luau    # Pop, Cascade, Drop, Swing, FadeIn
    ├── Interactions.luau # ButtonFX, Magnet, Burst, Typewriter
    ├── Shaders.luau      # Shiny, Glint, Gleam, Stroke, Flow, Spin
    ├── Card3D.luau       # Proyeksi 3D SurfaceGui AlwaysOnTop
    └── Timeline.luau     # Mesin keyframe multi-channel fwtl v1
```
