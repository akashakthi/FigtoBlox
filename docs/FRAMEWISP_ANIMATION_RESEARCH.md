# 🔬 Riset Mendalam: Framewisp Animation & Motion Subsystem

Dokumen ini mendokumentasikan hasil riset dan *reverse-engineering* mendalam terhadap arsitektur animasi, interaksi, dan *juice system* pada **Framewisp** (analisis berbasis `Framewisp.rbxm` versi 4.6 · 15.137 baris Luau).

---

## 1. Masalah Fundamental Animasi UI di Roblox Engine & Solusi Framewisp

Sebelum memahami implementasi kode, ada 3 tantangan berat di engine Roblox yang membuat animasi UI sering rusak (*jitter*, patah, atau merusak *layout*):

| Tantangan Roblox Engine | Dampak Tanpa Solusi | Solusi Arsitektural Framewisp |
|---|---|---|
| **Limitasi 1 `UIScale` per Object** | Jika efek *idle pulse* mengubah `UIScale.Scale = 1.05`, lalu kursor *hover* mengubah `UIScale.Scale = 1.1`, kedua animasi saling menimpa (*race condition*) dan UI bergetar hebat. | **Multi-Channel Composition Engine (`fwChannel` + `fwScaleApply`)**: `UIScale` ("`FW_Scale`") menampung beberapa child `NumberValue` (`k_juice`, `k_pop`, `k_hover`, `k_press`). Nilai akhir `UIScale.Scale` adalah hasil kali seluruh channel. |
| **Interferensi Auto-Layout (`UIListLayout`, `UIGridLayout`)** | Ketika elemen berada di dalam grid/list, engine Roblox mengunci `Position` dan `Size`. Menggeser tombol (*hover lift*, *shake*, *magnet*) menyebabkan seluruh item di grid ikut bergeser atau animasi ditolak. | **Layout Slot Isolation (`slotFor`)**: Framewisp membungkus elemen dalam *transparent container* (`_JSlot` / `_TLSlot`). Posisi slot tetap di grid, sedangkan elemen di dalamnya bebas bergerak & membesar di koordinat lokal `(0.5, 0.5)`. |
| **Garbage Collection Stutter (GC Spikes)** | Efek partikel ledakan tombol (*burst*) dan bintang berkilau (*sparkle*) yang membuat & menghapus puluhan instance per detik memicu lag frame di mobile. | **Zero-Allocation Particle Recycler**: Menggunakan *object pool* tetap (`spare.dot`, `spare.img`, `MAX_LIVE = 240`) tanpa memanggil `Instance.new()` berulang kali. |

---

## 2. Katalog Lengkap Efek Animasi & Rumus Fisikanya

### A. Micro-Interactions & Physics
1. **`_magnet` (Cursor Magnetic Attraction)**
   - Menggunakan fisika pegas harmonik teredam (*damped harmonic oscillator*):
     $$\vec{F} = -K \cdot (\vec{x} - \vec{target}) - C \cdot \vec{v}$$
     Dengan parameter stiffness $K = 260$ dan damping $C = 14$.
   - Sumbu kursor dideteksi dalam radius lingkaran `MAGNET_RADIUS = 60 px`. Jika kursor keluar, tombol memantul kembali ke posisi istirahat dengan integrasi semi-implicit Euler.

2. **`ButtonFX` (Dual-Tone Image Dimming & Dynamic Feedback)**
   - Berbeda dengan pendekatan amatir yang menumpuk `Frame` transparan hitam (yang merusak kontras gambar dan menambah draw call), Framewisp langsung memodulasi `ImageColor3` asli:
     - `HOVER`: Dikalikan faktor `0.80`.
     - `PRESS`: Dikalikan faktor `0.62`.
   - **Layer Protection (`_nodim` / `FigmaNoDim`)**: Layer badge angka, teks, atau permata di dalam tombol yang diberi tag `_nodim` tetap 100% terang.
   - Dilengkapi micro-motion: `_up` (terangkat 6 px), `_turn` (miring -5°), dan `_lean` (kemiringan sudut pandang).

3. **`_3D` / `_tilt` (True 3D Perspective Projection)**
   - Tidak menggunakan simulasi *skew 2D* palsu.
   - Framewisp membuat part tak terlihat di depan kamera frustum dan memasang `SurfaceGui` (`AlwaysOnTop = true`, `Face = Back`).
   - Jarak kamera dihitung presisi:
     $$spp = \frac{2 \cdot dist \cdot \tan(FOV / 2)}{ViewportSize.Y}$$
   - Rotasi CFrame part dimodulasi secara *real-time* mengikuti posisi kursor `(nx, ny)`. Pada layar sentuh (*mobile*), sistem beralih otomatis ke *breathing sway* sinusoidal.

4. **`_burst` (Radial Button Click Explosion)**
   - Partikel memancar dari tengah tombol dengan lintasan kurva *cubic ease-out*:
     $$e = 1 - (1 - p)^3$$
   - Fase *pop-in*: $p < 0.12 \implies \text{scale} \in [0.35, 1.0]$.
   - Fase *shrink*: $p > 0.12 \implies 1 - ((p - 0.12) / 0.88)^2$.
   - Fase *fade*: $p > 0.40 \implies ((p - 0.40) / 0.60)^{1.5}$.

5. **`_sparkle` (Procedural Diamond Twinkles)**
   - Membangun bintang berlian 4 sudut prosedural murni dari 2 `Frame` bersilang dan `UICorner` bulat tanpa membutuhkan asset tekstur eksternal.
   - Mendukung mode idle, mode hover focus, dan mode reward pulse (`element:SetAttribute("Sparkle", n)`).

6. **`_type` (UTF-8 Native Typewriter)**
   - Tidak memotong *string* (`string.sub`), yang biasanya merusak *tag* RichText dan menyebabkan layout teks melompat-lompat.
   - Menggunakan properti bawaan engine `MaxVisibleGraphemes` yang dipadukan dengan penghitungan grapheme `utf8.graphemes` dan `ContentText`.

---

### B. Ambient & Idle Motions
1. **`_pulse` (Harmonic Breathing)**:
   $$w = \frac{1 - \cos(t \cdot 2\pi \cdot speed)}{2}, \quad Scale = 1 + amp \cdot w$$
2. **`_jelly` (Coupled Organic Squash & Sway)**:
   $$Rotation = \sin(t \cdot 2\pi \cdot speed) \cdot amp, \quad Scale = 1 + 0.01 \cdot \sin(t \cdot 4\pi \cdot speed + 1)$$
3. **`_wiggle` (Intermittent Twitch)**:
   - Terjadi setiap $N$ detik (`WiggleEvery = 4s`).
   - Menghasilkan getaran sudut damped sine: $\sin(p \cdot 6\pi) \cdot angle \cdot (1 - p)$.
4. **`_shake` (Non-Repeating Dual Prime Frequency Rumble)**:
   - Menggunakan perkalian frekuensi prima non-komensurabel:
     $$\Delta x = \sin(53t) \cdot amp \cdot (1 - p), \quad \Delta y = \cos(47t) \cdot amp \cdot (1 - p)$$
   - Menjamin getaran terasa alami dan tidak pernah membentuk pola loop repetitif yang kaku.
5. **`_glow` (UIStroke Breathing Expansion)**:
   - Membesarkan dan mengecilkan ketebalan border `UIStroke` tanpa merusak stroke desain asli.

---

### C. Entrances (Transisi Masuk)
1. **`_drop` (Heavyweight Gravity Drop)**:
   - **Fase 1 (Jatuh Bebas)**: Bergerak turun dipercepat seperti gravitasi:
     $$y = -H \cdot (1 - p^2)$$
   - **Fase 2 (Benturan Tanah & Gepeng / Squash)**:
     $$q = \sin\left(\frac{t - T_f}{0.08} \cdot \frac{\pi}{2}\right), \quad ScaleX = 1 + 0.6 \cdot squash \cdot q, \quad ScaleY = 1 - squash \cdot q$$
   - **Fase 3 (Pantulan Elastis / Rebound)**:
     $$y = -H \cdot bounce \cdot \sin\left(\pi \cdot \min\left(1, \frac{r}{T_b}\right)\right)$$
   - Memicu efek suara landing otomatis via `SoundService`.
2. **`_swing` (Damped Pendulum)**:
   $$deg = A \cdot e^{-4p} \cdot \cos(2\pi \cdot n \cdot p)$$
   Dipadukan dengan kurva kenaikan skala Back.Out.

---

### D. Keyframe Timelines (`fwtl v1`)
- Mendukung dua lajur: `intro` (jalan 1x saat UI muncul) dan `loop` (berulang seterusnya).
- Menginterpolasi 6 channel: `scale`, `rot`, `x`, `y`, `op` (opacity), dan `pitch` (3D).
- Dilengkapi **Newton-Raphson 8-Iteration Solver** untuk mengevaluasi kurva Cubic Bezier kustom berformat CSS (`c:x1,y1,x2,y2`).

---

## 3. Transformasi Menjadi Library: `WispMotion`

Semua logika di atas telah direfaktor, dimodularisasi, dan dibungkus menjadi modul **`library/wisp-motion/`**:

- `WispMotion/init.luau` — Entry point utama & auto-binder.
- `WispMotion/ChannelComposer.luau` — Multi-channel scaling & rotation.
- `WispMotion/LayoutSlot.luau` — Layout isolation slotting.
- `WispMotion/SpringMath.luau` — Solver matematika fisika murni.
- `WispMotion/ParticlePool.luau` — Zero-allocation particle recycler.
- `WispMotion/Presets/Juice.luau` — Koleksi animasi ambient idle.
- `WispMotion/Presets/Entrances.luau` — Koleksi animasi entrance physics.
- `WispMotion/Presets/Interactions.luau` — Koleksi interaksi tombol, magnet, dan burst.
- `WispMotion/Presets/Shaders.luau` — Koleksi efek sweep gradien, gleam, dan stroke.
- `WispMotion/Presets/Card3D.luau` — Proyeksi perspektif 3D kartu.
- `WispMotion/Presets/Timeline.luau` — Mesin keyframe timeline.
