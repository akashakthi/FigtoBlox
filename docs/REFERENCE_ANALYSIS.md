# Analisis Teknis Referensi (`Framewisp.rbxm`)

Dokumen ini merangkum temuan teknis dari inspeksi statis terhadap plugin Studio `Framewisp.rbxm` (versi `4.6 · 2026-10-12`, 15.043 baris Luau) sebagai referensi arsitektur untuk pembangunan **FigtoBlox**.

> [!NOTE]
> File asli `.rbxm` dan hasil ekstraksi script-nya disimpan secara lokal di folder `reference/` (di-ignore dari Git) dan tidak dieksekusi secara langsung. Implementasi **FigtoBlox** dibangun mandiri di atas kontrak schema dan Local Bridge kita sendiri.

---

## 1. Pola Arsitektur Utama: *Thin Studio Importer + Rich Blueprint*

Semua keputusan konversi berat (pemilihan kelas Roblox, *flattening/baking* vektor menjadi PNG, kalkulasi *bounding box* teks, dan pemetaan *Auto Layout*) dilakukan di sisi **Exporter (Figma Plugin / Local Bridge)**. Plugin Roblox Studio bertugas membaca **Blueprint JSON** dan membangun instance secara deterministik.

### Struktur Kontrak Blueprint JSON
```json
{
  "format": "framewisp-blueprint",
  "rev": 1,
  "exporter": "figtoblox-1.0.0",
  "canvas": { "w": 766, "h": 678 },
  "screen": { "w": 1920, "h": 1080 },
  "place": { "x": 960, "y": 540 },
  "warnings": [
    { "code": "FONT_FALLBACK", "detail": "Font 'Clash Display' mapped to 'Montserrat'" }
  ],
  "root": {
    "name": "ShopModal",
    "className": "Frame",
    "properties": {
      "Size": { "w": 766, "h": 678 },
      "Position": { "x": 577, "y": 201 },
      "BackgroundColor3": [28, 28, 36],
      "BackgroundTransparency": 0,
      "ClipsDescendants": false,
      "Visible": true,
      "ZIndex": 1
    },
    "attributes": {
      "FigmaNodeId": "12:345",
      "FigmaAction": "panel"
    },
    "modifiers": [
      {
        "className": "UICorner",
        "properties": {
          "CornerRadius": { "scale": 0, "offset": 16 }
        }
      },
      {
        "className": "UIStroke",
        "properties": {
          "Color3": [255, 255, 255],
          "Thickness": 2,
          "Transparency": 0.8,
          "FigmaStrokeW": 2
        }
      }
    ],
    "children": []
  }
}
```

---

## 2. Solusi Masalah Klasik Konversi Figma → Roblox

### A. Perbedaan Ukuran & Baseline Font (`FW_EM_RATIO` & `FW_BASE_FRAC`)
- **Masalah:** Di Figma, `fontSize` adalah ukuran `em` tipografi, sedangkan di Roblox `TextSize` adalah tinggi seluruh *glyph bounding box* (`(hhea.ascent - hhea.descent) / unitsPerEm`). Akibatnya, font seperti `TitilliumWeb` tampak 31% lebih kecil dan `PressStart2P` tampak 37% lebih kecil jika dipasang mentah.
- **Solusi:**
  - Menyimpan tabel kalibrasi untuk 42 font bawaan Roblox (`FW_EM_RATIO` untuk rasio tinggi box per em, dan `FW_BASE_FRAC` untuk posisi *baseline* di dalam *line box*).
  - Menyimpan atribut `FigmaFontSize`, `FigmaTextW` (lebar tinta teks di Figma), dan `FigmaInkC` agar *TextScaler* di Studio bisa menyesuaikan ukuran dan posisi vertikal teks secara presisi.
  - **Urutan Properti Penting:** Saat menyetel properti teks di Roblox, **`TextWrapped` harus di-set SEBELUM `TextScaled`**, karena mengubah `TextWrapped = false` di engine Roblox secara otomatis me-reset `TextScaled` menjadi `false`.

### B. Resolusi Decal ID → Image Asset ID (`resolveImage`)
- **Masalah:** Ketika kita meng-upload PNG melalui Roblox Open Cloud Assets API (`AssetType = Decal`), ID yang dikembalikan oleh API adalah **Decal Asset ID**, bukan **Image Asset ID** yang dibutuhkan oleh `ImageLabel.Image`. Selain itu, gambar yang baru di-upload sering tertahan moderasi beberapa detik hingga menit sehingga UI tampak kosong/transparan.
- **Solusi:**
  1. Simpan ID sumber di atribut `FW_ImageSource`.
  2. Panggil `game:GetObjects("rbxassetid://" .. decalId)` di dalam `pcall` di Studio untuk mengekstrak `obj.Texture` (yang berisi `rbxassetid://<imageId>`).
  3. Selama gambar belum berhasil di-resolve (masih diproses/dimoderasi Roblox), tampilkan `Frame` sementara bernama `FW_PendingImage` (`Archivable = false`, warna ungu transparan) agar desainer tetap melihat blok gambarnya di editor, sambil menjalankan *background retry worker* otomatis.

### C. Live Sync & In-Place Diffing (`reconcileScreen` / `reconcileNode`)
- **Masalah:** Jika desainer memperbarui warna/layout di Figma lalu mengimpor ulang ke Studio, cara naif (menghapus `ScreenGui` lama dan membuat baru) akan menghancurkan semua `LocalScript`, koneksi event, atau elemen tambahan yang sudah dibuat programmer di Studio.
- **Solusi:**
  - Setiap instance yang dibuat oleh importer diberi atribut `FW_Owned = true` dan `FigmaNodeId = "<id-layer-figma>"`.
  - Saat melakukan **Live Sync / Re-import**:
    - Anak-anak instance yang **tidak** memiliki `FW_Owned = true` (misalnya `LocalScript` buatan developer atau `Frame` tambahan manual) **tidak pernah disentuh atau dihapus**.
    - Jika sebuah layer di Figma berubah kelas di Roblox (misalnya dari `Frame` menjadi `ImageButton` karena diberi tag `_button`), importer membuat *shell* instance baru dengan kelas baru, lalu **memindahkan (`adoptDeveloperChildren`)** seluruh script dan child milik developer ke instance baru tersebut.
    - Jika sebuah layer dihapus di Figma namun memiliki referensi/anak di Studio, instance tersebut tidak langsung di-`Destroy()`, melainkan dipindahkan ke folder `FramewispRemoved` (`Visible = false`) agar tetap bisa diselamatkan.

### D. Aturan Konversi `Scale` ↔ `Offset` yang Benar
- `Position` dan `Size` dihitung terhadap `Parent.AbsoluteSize`, **kecuali** jika `Parent` adalah `ScrollingFrame`, maka harus dihitung terhadap `Parent.AbsoluteCanvasSize`.
- `ScrollingFrame.CanvasSize` dalam mode `Scale` diukur oleh engine Roblox terhadap **`ScrollingFrame.Parent.AbsoluteSize`**, **bukan** terhadap ukuran `ScrollingFrame` itu sendiri.
- `UICorner.CornerRadius` dalam mode `Scale` diukur terhadap **sisi terpendek** (`math.min(AbsoluteSize.X, AbsoluteSize.Y)`).
- `UIStroke` pada `TextButton`/`TextLabel` secara default menggunakan `ApplyStrokeMode = Contextual` (memberi outline pada huruf). Jika `TextButton` digunakan sebagai kotak tombol (`Text = ""`), `ApplyStrokeMode` wajib diubah ke `Enum.ApplyStrokeMode.Border` agar garis pinggir tombol tidak hilang.
