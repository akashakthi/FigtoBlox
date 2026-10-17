# Prompt & Spesifikasi Implementasi: TurtleRace Toony Pop 3D Jelly HUD (`HUDScreen.luau`)

Dokumen ini berisi spesifikasi lengkap hasil desain Figma **`TR / HUD Toony Pop` (`27:25831`)** & **`TR / Toony Pop Components` (`27:25832`)** untuk langsung dieksekusi oleh AI Agent di workspace **TurtleRace** (`D:\Axentive\Tools\TurtleRace`).

---

## 📋 Copy-Paste Prompt (Untuk Chat Workspace `TurtleRace`)

Salin dan kirim teks di bawah ini ke chat project **TurtleRace**:

```text
Baca dan eksekusi penuh spesifikasi di `docs/design-system/PROMPT_IMPLEMENT_TOONY_HUD.md`.
Update `src/client/Experience/HUDScreen.luau` (serta tambahkan icon/helper bila diperlukan) agar tampilan MainHUD di Roblox Studio 100% sesuai desain Figma `TR / HUD Toony Pop` (3D Glossy Jelly Cushion Artstyle dengan 100% Color Palette asli TurtleRace `#142E47` navy outline, raised cushion face + 3D bottom lip + top glossy dome, currency pills berwarna Gold/Cyan/Violet dengan tombol `+` hijau 3D, AreaBanner pill putih-cyan dengan icon kura-kura, dan QuickActions dengan ImageLabel icon asli tanpa emoji teks).
Pastikan semua nama Instance, BindableEvent, fungsi publik (`Render`, `SetDailyTasksClaimableCount`, `Show`, `Hide`, `SetVisible`, `Destroy`), dan responsive layout (`compact` / `portrait` / `desktop`) tetap 100% kompatibel tanpa regresi. Setelah selesai, jalankan/verifikasi di Roblox Studio.
```

---

## 1. Tujuan & Prinsip Utama

1. **Ganti Visual Flat menjadi 3D Glossy Jelly Cushion (Sesuai Figma `27:26154`):**
   - Tombol dan pill di `HUDScreen.luau` saat ini hanya memakai 1 frame datar dengan `UIGradient` 2 warna.
   - Ubah konstruksi visual setiap tombol/pill di `HUDScreen.luau` menjadi **3-lapis native Roblox GUI** (tanpa perlu gambar background tombol eksternal yang bisa blur saat di-resize):
     1. **Outer 3D Base & Bottom Lip (`btn` / `pill`):** Memakai `UIGradient` vertikal yang di bagian bawahnya (`0.78 -> 1.00`) berwarna gelap pekat (`lip3D`) dari warna tombol itu sendiri, dibungkus `UIStroke` tebal **`#142E47`** (`2.5px` desktop, `2px` compact).
     2. **Raised Cushion Face (`InnerRim` Frame):** Berada di dalam tombol dengan inset `2px` di kiri/kanan/atas dan menyisakan **`6px`–`7px` di bagian bawah** (`Size = UDim2.new(1, -4, 1, -8)`, `Position = UDim2.fromOffset(2, 2)`), sehingga bagian bawah parent terlihat sebagai **3D bottom lip** tebal. Memiliki `UIGradient` 3-titik (`topBright -> midMain -> bottomRich`) dan `UIStroke` dalam (`1.25px`, warna `specularEdge`, `Transparency = 0.28`).
     3. **Upper-Half Specular Dome (`GlossCap` Frame):** Berada di separuh atas `InnerRim` (`Size = UDim2.new(1, -8, 0.44, 0)`, `Position = UDim2.fromOffset(4, 2)`) dengan `BackgroundColor3 = Color3.new(1, 1, 1)` dan `UIGradient` transparan (`0.52` di atas → `0.88` di `0.75` → `1.0` di bawah) untuk memberikan kilau kubah kaca (*glossy dome*).
2. **100% Color Palette Asli TurtleRace (TANPA Warna Coklat):**
   - Semua *outline* luar dan *text stroke* wajib menggunakan **TurtleRace Deep Navy `#142E47`** (`Color3.fromHex("#142E47")`).
3. **Gunakan Asset Image Icon Asli (`TurboIcons` & `TurtleRaceUIAssets`), Bukan Emoji Teks:**
   - Hapus penggunaan emoji teks (`"🔥"`, `"🏠"`, `"🏁"`, `"⚡"`, `"🐢"`) pada `StreakPill`, `AreaBanner`, dan `BottomFrame` (`HOME`, `TRACK`, `UPGRADE`), ganti dengan `ImageLabel` menggunakan `rbxassetid://` yang sudah ada di project.

---

## 2. Tabel Palet Warna Resmi (`TR_PALETTE` dari Figma `27:25832`)

Setiap elemen memiliki 5 token warna: `{ Top = ..., Mid = ..., Bottom = ..., Lip = ..., Edge = ... }`:

```luau
local TR_OUTLINE = Color3.fromHex("#142E47")

local TR_PALETTE = {
	Shop     = { Top = "#FFD438", Mid = "#FF8800", Bottom = "#E05500", Lip = "#9E3300", Edge = "#FFF39E" },
	Turtles  = { Top = "#5CE6FF", Mid = "#149BF5", Bottom = "#0960C4", Lip = "#063C85", Edge = "#C2F8FF" },
	Tasks    = { Top = "#88FF2E", Mid = "#2BD130", Bottom = "#109424", Lip = "#096116", Edge = "#DCFF9E" },
	Trade    = { Top = "#52FFE4", Mid = "#10C9B0", Bottom = "#06857A", Lip = "#045752", Edge = "#C4FFF5" },
	Reward   = { Top = "#FFF04D", Mid = "#FFB300", Bottom = "#D96B00", Lip = "#964300", Edge = "#FFFAB3" },
	Settings = { Top = "#DF80FF", Mid = "#9830F5", Bottom = "#5E12B8", Lip = "#3B087A", Edge = "#F5D6FF" },
	Home     = { Top = "#88FF2E", Mid = "#2BD130", Bottom = "#109424", Lip = "#096116", Edge = "#DCFF9E" },
	Track    = { Top = "#FFE038", Mid = "#FF9400", Bottom = "#D45200", Lip = "#913300", Edge = "#FFF5A6" },
	Upgrade  = { Top = "#5CE6FF", Mid = "#1988F5", Bottom = "#0A52B8", Lip = "#063580", Edge = "#C2F8FF" },
	Profile  = { Top = "#5CE6FF", Mid = "#1988F5", Bottom = "#0A52B8", Lip = "#063580", Edge = "#C2F8FF" },
	Coins    = { Top = "#FFE44D", Mid = "#FFA600", Bottom = "#D46200", Lip = "#8F3D00", Edge = "#FFF7AD" },
	Pearls   = { Top = "#5CE6FF", Mid = "#1296F0", Bottom = "#085EB8", Lip = "#053C7A", Edge = "#C2F8FF" },
	Streak   = { Top = "#E878FF", Mid = "#A224EB", Bottom = "#640FA8", Lip = "#3E076E", Edge = "#F7D6FF" },
}
```

---

## 3. Helper Builder `apply3DJellySurface` (Luau)

Tambahkan fungsi helper ini di dalam `src/client/Experience/HUDScreen.luau` untuk membangun 3-layer *3D Jelly Cushion* pada tombol navigasi, kapsul profil, currency pills, dan quick actions:

```luau
local function apply3DJellySurface(target: GuiObject, toneKey: string, radius: number, bottomLipPx: number?)
	local pal = TR_PALETTE[toneKey] or TR_PALETTE.Turtles
	local lipH = bottomLipPx or 7

	-- Bersihkan dekorasi lama dari Glass.Surface bila ada
	for _, ch in target:GetChildren() do
		if ch:IsA("UIGradient") or ch:IsA("UIStroke") or ch:IsA("UICorner")
			or ch.Name == "InnerRim" or ch.Name == "GlossCap" or ch.Name == "DropShadow" then
			ch:Destroy()
		end
	end

	target.BackgroundColor3 = Color3.new(1, 1, 1)
	target.BackgroundTransparency = 0
	target.BorderSizePixel = 0

	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, radius)
	corner.Parent = target

	-- 1. Outer 3D Base & Self-Colored Bottom Lip
	local baseGrad = Instance.new("UIGradient")
	baseGrad.Name = "BaseLipGradient"
	baseGrad.Rotation = 90
	baseGrad.Color = ColorSequence.new({
		ColorSequenceKeypoint.new(0.00, Color3.fromHex(pal.Mid)),
		ColorSequenceKeypoint.new(0.60, Color3.fromHex(pal.Bottom)),
		ColorSequenceKeypoint.new(0.76, Color3.fromHex(pal.Lip)),
		ColorSequenceKeypoint.new(1.00, Color3.fromHex(pal.Lip)),
	})
	baseGrad.Parent = target

	local outerStroke = Instance.new("UIStroke")
	outerStroke.Name = "OuterNavyStroke"
	outerStroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	outerStroke.Color = TR_OUTLINE
	outerStroke.Thickness = 2.5
	outerStroke.Transparency = 0
	outerStroke.Parent = target

	-- 2. Raised Cushion Face (InnerRim)
	local rim = Instance.new("Frame")
	rim.Name = "InnerRim"
	rim.Active = false
	rim.Position = UDim2.fromOffset(2, 2)
	rim.Size = UDim2.new(1, -4, 1, -(2 + lipH))
	rim.BackgroundColor3 = Color3.new(1, 1, 1)
	rim.BorderSizePixel = 0
	rim.ZIndex = target.ZIndex + 1
	rim.Parent = target

	local rimCorner = Instance.new("UICorner")
	rimCorner.CornerRadius = UDim.new(0, math.max(6, radius - 2))
	rimCorner.Parent = rim

	local rimGrad = Instance.new("UIGradient")
	rimGrad.Rotation = 90
	rimGrad.Color = ColorSequence.new({
		ColorSequenceKeypoint.new(0.00, Color3.fromHex(pal.Top)),
		ColorSequenceKeypoint.new(0.48, Color3.fromHex(pal.Mid)),
		ColorSequenceKeypoint.new(1.00, Color3.fromHex(pal.Bottom)),
	})
	rimGrad.Parent = rim

	local rimStroke = Instance.new("UIStroke")
	rimStroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	rimStroke.Color = Color3.fromHex(pal.Edge)
	rimStroke.Thickness = 1.5
	rimStroke.Transparency = 0.25
	rimStroke.Parent = rim

	-- 3. Upper-Half Glossy Specular Dome (GlossCap)
	local gloss = Instance.new("Frame")
	gloss.Name = "GlossCap"
	gloss.Active = false
	gloss.Position = UDim2.fromOffset(4, 2)
	gloss.Size = UDim2.new(1, -8, 0.44, 0)
	gloss.BackgroundColor3 = Color3.new(1, 1, 1)
	gloss.BorderSizePixel = 0
	gloss.ZIndex = target.ZIndex + 2
	gloss.Parent = rim

	local glossCorner = Instance.new("UICorner")
	glossCorner.CornerRadius = UDim.new(0, math.max(5, radius - 5))
	glossCorner.Parent = gloss

	local glossGrad = Instance.new("UIGradient")
	glossGrad.Rotation = 90
	glossGrad.Transparency = NumberSequence.new({
		NumberSequenceKeypoint.new(0.00, 0.52),
		NumberSequenceKeypoint.new(0.75, 0.88),
		NumberSequenceKeypoint.new(1.00, 1.00),
	})
	glossGrad.Parent = gloss
end
```

> **Catatan Penting `ZIndex`:** Karena `InnerRim` memakai `ZIndex = target.ZIndex + 1` dan `GlossCap` memakai `ZIndex = target.ZIndex + 2`, pastikan semua konten tombol/pill (seperti `MenuIcon`, `MenuLabel`, `CoinsAmount`, `PlusButton`, dll.) diberi **`ZIndex = target.ZIndex + 3`** (atau lebih tinggi) agar berada di atas permukaan kaca glossy!

---

## 4. Detail Perubahan per Kuadran di `HUDScreen.luau`

### A. Kuadran 1 — `TopFrame` (`ProfileContainer` & `Currencies`)

1. **`ProfileContainer` (Kiri Atas — `248×54` Desktop):**
   - Panggil `apply3DJellySurface(profileBg, "Profile", 20, 6)`.
   - `AvatarBox` (`38×38`, `Position = UDim2.new(0, 8, 0.5, -21)`): tampilkan fallback icon kura-kura (`TurboIcons.Turtles = "rbxassetid://103418424645655"`) di belakang `AvatarImage` headshot pemain (`ZIndex = 4`).
   - `PlayerName`: `Font = Enum.Font.FredokaOne`, `TextColor3 = Color3.new(1, 1, 1)`, `TextStrokeColor3 = TR_OUTLINE`, `TextStrokeTransparency = 0`, `ZIndex = 4`, `PreserveTextColor = true`, `PreserveTextStroke = true`.
   - `CollectionButton`:
     - Hit area tetap `44×44` (`BackgroundTransparency = 1`), di dalamnya buat badge visual `CollectionBadge` ukuran `34×34` (`AnchorPoint = Vector2.new(0.5, 0.5)`, `Position = UDim2.fromScale(0.5, 0.5)`).
     - Beri `apply3DJellySurface(collectionBadge, "Settings", 12, 4)` (warna Violet `#DF80FF -> #9830F5 -> #5E12B8` dengan border `#142E47`).
     - Teks bintang `"★"` berwarna kuning emas `#FFD438` dengan `TextStrokeColor3 = TR_OUTLINE`, `TextStrokeTransparency = 0`, `ZIndex = 6`.

2. **`Currencies` (`CoinsPill`, `GemsPill`, `StreakPill` — Tengah Atas):**
   - **`CoinsPill` (`176×48` desktop, `114×40` compact):**
     - Panggil `apply3DJellySurface(coinsFrame, "Coins", 22, 6)`.
     - Icon Koin: gunakan `ImageLabel` langsung (`28×28`, `Position = UDim2.new(0, 8, 0.5, -16)`, `ZIndex = 4`, `BackgroundTransparency = 1`, `Image = TurboIcons.Coin`) **tanpa** bulatan kuning di belakangnya.
     - `CoinsAmount`: `Font = Enum.Font.FredokaOne`, putih `#FFFFFF` dengan stroke `#142E47` (`TextStrokeTransparency = 0`, `ZIndex = 4`, `PreserveTextColor = true`, `PreserveTextStroke = true`).
     - `PlusButton` (`28×28`, `Position = UDim2.new(1, -8, 0.5, -2)`):
       - Gunakan `apply3DJellySurface(plus, "Tasks", 14, 3)` (hijau cerah `#88FF2E -> #2BD130 -> #109424` + border `#142E47` `2px`).
       - Buat `TextLabel` `"+"` di dalamnya (`ZIndex = plus.ZIndex + 3`, putih `#FFFFFF`, stroke `#142E47`).
   - **`GemsPill` / Pearls (`144×48` desktop, `110×40` compact):**
     - Panggil `apply3DJellySurface(gemsFrame, "Pearls", 22, 6)`.
     - Icon Gem: `ImageLabel` langsung (`28×28`, `Image = TurboIcons.Gem`, `BackgroundTransparency = 1`, `ZIndex = 4`).
     - `PearlsAmount`: putih `#FFFFFF` dengan stroke `#142E47` (`ZIndex = 4`).
     - `PlusButton`: sama persis dengan `CoinsPill` (tombol `+` hijau 3D).
   - **`StreakPill` (`144×48` desktop, disembunyikan saat `compact`):**
     - Panggil `apply3DJellySurface(streakFrame, "Streak", 22, 6)` (warna Violet `#E878FF -> #A224EB -> #640FA8`).
     - Icon Streak: ganti emoji `"🔥"` menjadi `ImageLabel` (`28×28`, `Position = UDim2.new(0, 8, 0.5, -16)`, `BackgroundTransparency = 1`, `Image = TurboIcons.Trophy` / `"rbxassetid://97298579428214"`, `ZIndex = 4`).
     - `StreakAmount`: tampilkan format `"{n} days"` (contoh `"0 days"` atau `"2 days"` di `HUDScreen:Render`), putih `#FFFFFF` dengan stroke `#142E47` (`ZIndex = 4`).

### B. Kuadran 2 & 3 — `LeftFrame` (`SHOP`, `TURTLES`, `TASKS`) & `RightNav` (`TRADE`, `REWARD`, `SETTINGS`)

1. Di dalam `createBubblyNavButton`:
   - Petakan `label` ke `toneKey`:
     - `SHOP` → `"Shop"`
     - `TURTLES` → `"Turtles"`
     - `TASKS` → `"Tasks"`
     - `TRADE` → `"Trade"`
     - `REWARD` → `"Reward"`
     - `SETTINGS` → `"Settings"`
   - Panggil `apply3DJellySurface(btn, toneKey, 20, 7)`.
   - Pastikan `MenuIcon` (`54×54` desktop, `24×24` compact) memiliki `ZIndex = btn.ZIndex + 3`.
   - Pastikan `MenuLabel` (`FredokaOne`, putih `#FFFFFF`, `TextStrokeColor3 = TR_OUTLINE`, `TextStrokeTransparency = 0`, `PreserveTextColor = true`, `PreserveTextStroke = true`) memiliki `ZIndex = btn.ZIndex + 4`.
   - Pada `layout(viewport)`, saat `compact` aktif (`edge = 50` atau `44`), sesuaikan `InnerRim.Size = UDim2.new(1, -4, 1, if compact then -6 else -9)` dan `UICorner` (`14px` saat compact, `20px` saat desktop).

### C. Kuadran 4 — `BottomFrame` (`AreaBanner` + `HOME`, `TRACK`, `UPGRADE`)

1. **`AreaBanner` Pill (`230×26` desktop / `206×22` compact):**
   - Buat frame `AreaBanner` (`Name = "AreaBanner"`, `Size = UDim2.fromOffset(230, 26)`, `AnchorPoint = Vector2.new(0.5, 0)`, `Position = UDim2.new(0.5, 0, 0, 0)`) di dalam `BottomFrame`.
   - Beri `UICorner` (`CornerRadius = UDim.new(0, 13)`), `UIStroke` (`Color = TR_OUTLINE`, `Thickness = 2`), dan `UIGradient` (`Rotation = 90`, `#FFFFFF` → `#D5EDF5`).
   - Tambahkan `ImageLabel` icon kura-kura kecil di kiri dalam `AreaBanner` (`Size = UDim2.fromOffset(18, 18)`, `Position = UDim2.new(0, 10, 0.5, -9)`, `BackgroundTransparency = 1`, `Image = TurboIcons.Turtles`).
   - Masukkan `self._areaLbl` (`Name = "AreaText"`) ke dalam `AreaBanner` (`Position = UDim2.fromOffset(32, 0)`, `Size = UDim2.new(1, -38, 1, 0)`, `Text = "TURTLE SANCTUARY"`, `TextColor3 = TR_OUTLINE`, `TextStrokeTransparency = 1`, `SetAttribute("PreserveTextColor", true)`, `SetAttribute("PreserveTextStroke", true)`).
   - Pada `HUDScreen:Render` atau tempat lain yang mengubah `self._areaLbl.Text`, pastikan tetap aman karena `self._areaLbl` tetap merujuk ke `AreaText`.

2. **Tombol `QuickActions` (`HOME`, `TRACK`, `UPGRADE` di `bottomCenter`):**
   - Ukuran desktop: `BottomFrame` lebar `436×84`, masing-masing tombol `140×50` (`CornerRadius = 18`). Saat `compact`: tinggi `44`, `CornerRadius = 14`.
   - Di dalam `createBottomPill(text, toneKey, iconAssetId, callback)`:
     - Panggil `apply3DJellySurface(btn, toneKey, 18, 6)`.
     - Buat `ImageLabel` (`Name = "PillIcon"`, `Size = UDim2.fromOffset(24, 24)`, `Position = UDim2.new(0, 10, 0.5, -14)`, `BackgroundTransparency = 1`, `Image = iconAssetId`, `ZIndex = btn.ZIndex + 3`).
     - Buat `TextLabel` (`Name = "PillLabel"`, `Position = UDim2.fromOffset(36, -2)`, `Size = UDim2.new(1, -42, 1, -4)`, `Text = text`, `Font = Enum.Font.FredokaOne`, `TextColor3 = Color3.new(1, 1, 1)`, `TextStrokeColor3 = TR_OUTLINE`, `TextStrokeTransparency = 0`, `ZIndex = btn.ZIndex + 3`, `PreserveTextColor = true`, `PreserveTextStroke = true`).
     - Saat `compact` aktif di `layout()`, sembunyikan `PillIcon` (`PillIcon.Visible = not compact`) dan pusatkan `PillLabel` (`Position = UDim2.fromOffset(4, -1)`, `Size = UDim2.new(1, -8, 1, -4)`), persis seperti *component property* `Show Icon = false` pada `TR/Toony/QuickAction` di Figma!
   - Asset ID untuk ketiga tombol QuickAction:
     - `HOME`: `toneKey = "Home"`, icon `TurboIcons.Land` (`"rbxassetid://91471968209702"`) atau icon Home SVG yang telah di-upload.
     - `TRACK`: `toneKey = "Track"`, icon `TurtleRaceUIAssets.Challenge.Icon.CheckeredFlag` (`"rbxassetid://91356212880218"`).
     - `UPGRADE`: `toneKey = "Upgrade"`, icon `TurboIcons.Speed` (`"rbxassetid://74639086639714"`).

---

## 5. Bonus — Sinkronisasi Visual Store (`EggShopScreen.luau`) ke 3D Glossy Jelly Cushion

Selain `HUDScreen.luau`, desain `Store / Improved` (`14:5166` s/d `14:1949`) dan komponen `TR / Store Polished Components` (`28:26637`) di Figma juga telah di-upgrade ke **3D Glossy Jelly Cushion** menggunakan palet resmi TurtleRace:

- **`ModalShell` (Outer Store Frame — Vibrant Sky-Azure 3D Cushion):**
  - Palet `ModalShell`: `Top = #75F0FF`, `Mid = #1E9FF5`, `Bottom = #0B63BD`, `Lip3D = #063875`, `Edge = #C7FAFF`, `CornerRadius = 24px`, `BottomLip = 9px`, `UIStroke = 3.5px (#142E47)`.
- **`StoreScroller` (Bright Milky-Ice Recessed Content Well):**
  - `UIGradient` vertikal `90°`: `#BCE8FA -> #DEF5FF -> #F5FCFF`, `CornerRadius = 18px`, `UIStroke = 2.5px (#142E47)`.
- **`TR/Store/Header`:**
  - Palet `Header`: `Top = #5CE6FF`, `Mid = #1478EB`, `Bottom = #08429C`, `Lip3D = #04245C`, `Edge = #C2F8FF`, `CornerRadius = 16px`, `BottomLip = 6px`.
  - Tombol `Close` (`40×40`): Menggunakan icon **Vivid Ruby-Crimson 3D Glossy Close** (`assets/ui/toony-pop/TR_Toony_Icon_Close.png` / komponen Figma `TR/Store/Icon/Close`) dengan bodi merah *ruby-crimson* pekat & *glossy* (`#FF2A44 -> #D90B26 -> #8F0016`, tidak pudar), simbol `"✖"` *chunky* putih 3D, dan *outline* `#142E47`.
- **`TR/Store/SectionTab` (`Eggs`, `Gamepasses`, `Money`):**
  - `Active` (`Eggs`): **Warm Honey-Gold / Sunburst Amber** (`Top = #FFF480`, `Mid = #FFC72C`, `Bottom = #E69100`, `Lip3D = #9E5800`, `Edge = #FFFFCC`) — senada dengan tombol `Turtles` / `Coins` di HUD dan tidak membuat mata lelah.
  - `Inactive` (`Gamepasses`, `Money`): **Soft Slate-Azure** (`Top = #78A8E8`, `Mid = #416FB0`, `Bottom = #284A80`, `Lip3D = #183059`, `Edge = #BFE0FF`).
- **`EggCard_*` (4 Kartu Telur Utama):**
  - `MeadowShellEgg`: `['#F2FFE8', '#C6F794', '#6EE038', '#148A22', '#FFFFFF']`
  - `MysticShellEgg`: `['#F8EBFF', '#DFA8FF', '#A654F7', '#5210A3', '#FFFFFF']`
  - `AncientCarapaceEgg`: `['#FFF9DE', '#FFDF75', '#FFA819', '#B84D00', '#FFFFFF']`
  - `TitanCrownEgg`: `['#FFF2E2', '#FFC480', '#FF7824', '#A82900', '#FFFFFF']`
  - Nama Telur (`EggName`): Putih `#FFFFFF` + stroke `#142E47` (`2px`).
  - Status (`EggStatus`): Putih `#FFFFFF` + stroke `#142E47` (`1.5px`).
  - Ringkasan Odds (`OddsSummary`): Kuning Koin `#FFE23B` + stroke `#142E47` (`1.6px`).
- **`TR/Store/Action` (`VIEW ALL ODDS`, `×1`, `×3`):**
  - `Coins`: Hijau Emerald (`#88FF2E -> #2BD130 -> #109424`, Lip `#096116`)
  - `Robux`: Biru Cerah (`#5CE6FF -> #1988F5 -> #0A52B8`, Lip `#063580`)
  - `Info` (`VIEW ALL ODDS`): Cyan-Blue (`#5CE6FF -> #1490EB -> #0958AD`, Lip `#063875`)

---

## 6. Bonus 2 — Sinkronisasi Visual Daily Login (`Rewards / Existing` & `Rewards / Improved` di Figma)

Seluruh frame Daily Login (`14:12507` `Rewards / Existing / 1380×640` dan `14:12602` s/d `14:13316` `Rewards / Improved / *`) telah di-redesign menjadi **3D Glossy Jelly Cushion** dengan **High-Contrast Dark Showcase Stage** dan **Progressive Rarity Escalation (Day 1 → Day 7)**:

- **`ModalShell` (Outer Frame):** Vibrant Sky-Azure 3D Cushion (`#75F0FF → #1E9FF5 → #0B63BD`, Lip3D `#063875`, Edge `#C7FAFF`, `CornerRadius = 24px`, `UIStroke = 3.5px #142E47`).
- **`Header` (`DAILY REWARDS`):** Royal-Cobalt 3D Jelly (`#5CE6FF → #1478EB → #08429C`, Lip3D `#04245C`) + tombol `Close` menggunakan **Vivid Ruby-Crimson 3D Glossy Close Icon** (`assets/ui/toony-pop/TR_Toony_Icon_Close.png`).
- **`Content` (Inner Scroll Well):** Bright Milky-Ice Recessed Well (`#BCE8FA → #DEF5FF → #F5FCFF`, `CornerRadius = 18px`, `UIStroke = 2.5px #142E47`).
- **Arsitektur Kartu `Day 1` s/d `Day 7` (Anti-Tabrakan Warna + Makin Tinggi Rarity Makin Meriah):**
  1. **`DayHeaderRibbon` (3D Rarity Header Pill di bagian atas kartu):**
     - `Day 1`: `'DAY 1'` — Common Steel-Blue (`#5CE6FF → #1E88E5 → #0D47A1`)
     - `Day 2`: `'DAY 2'` — Uncommon Mint-Emerald (`#75FF9E → #1ED760 → #0B8A3E`)
     - `Day 3`: `'★ DAY 3 · TODAY!'` — Active Sunburst Gold (`#FFF066 → #FFB300 → #CC6600`) di atas kartu **Electric Aqua-Cyan** (`#E8FFFF → #78EEFF → #19BDF5`) sehingga tombol kuning `CLAIM!` dan koin emas tidak bertabrakan dengan warna kartu.
     - `Day 4`: `'DAY 4 · RARE'` — Rare Sapphire-Cobalt (`#63B8FF → #1968E6 → #0A358A`)
     - `Day 5`: `'★ DAY 5 · EPIC'` — Epic Royal Amethyst (`#E580FF → #9B26E6 → #52098A`)
     - `Day 6`: `'★ DAY 6 · EPIC+'` — Epic+ Magenta-Berry (`#FF80D5 → #E01988 → #85064E`)
     - `Day 7`: `'👑 DAY 7 · GRAND PRIZE JACKPOT 👑'` — Legendary Crimson-Gold (`#FF854D → #E62E19 → #8A0B0B`) di atas kartu **Sunburst Gold-Amber** (`#FFFCE0 → #FFD84D → #FF8C19`).
  2. **`RewardIconPod` (High-Contrast Dark Midnight Showcase Stage):**
     - Menggunakan panggung gelap kontras tinggi (`#1A3B63 → #0E223B` untuk Day 1–4, `#2B1452 → #15072E` untuk Day 5–6, `#2E1654 → #14082B` dengan *golden inner glow* `#FFD438` untuk Day 7) sehingga icon `Coin` kuning dan `Gem` biru muda 100% menyala dan **tidak pernah bertabrakan** dengan warna bodi kartu.
  3. **Komposisi Icon Progresif (Makin Tinggi Hari Makin Meriah):**
     - `Day 1`: `1× Coin` (`40×40`)
     - `Day 2`: `1× Gem/Pearl` (`42×42`)
     - `Day 3 (Today)`: `2× Overlapping Gold Coins` (`36×36` + `44×44`, `itemSpacing = -10`)
     - `Day 4 (Rare)`: `2× Coins + 1× Gem` (`34×34` + `42×42` + `38×38`, `itemSpacing = -6`)
     - `Day 5 (Epic)`: `3× Gold Coin Treasure Fan` (`34×34` + `46×46` + `34×34`, `itemSpacing = -8`)
     - `Day 6 (Epic+)`: `3× Diamond Pearl Cluster` (`34×34` + `46×46` + `34×34`, `itemSpacing = -8`)
     - `Day 7 (Grand Prize Jackpot)`: **`2× Gold Coins` + Icon Peti Harta Karun 3D (`assets/ui/toony-pop/TR_Toony_Icon_GrandPrizeChest.png`, `68×56`) + `2× Diamond Pearls`** di dalam panggung lebar (`288×58`).
- **Footer CTA (`CLAIM TODAY'S REWARD`):** Emerald-Lime 3D Jelly Bar (`#88FF2E → #2BD130 → #109424`, Lip3D `#096116`, teks `FredokaOne` putih `#FFFFFF` + stroke `#142E47`).

---

## 7. Bonus 3 — Redesign UX & Visual 3D Jelly untuk `TURTLE RACE` (`RacePrep`), `DAILY TASKS`, dan `UPGRADE TURTLE` (`Merger`)

Seluruh layar inti permainan (`14:14574` `RacePrep / Improved`, `14:12099` `Tasks / Improved`, `14:10454` `Merger / Improved`, `14:3391` `Sell / Improved`, serta *Master Components* `8:332`, `8:302`, `8:323..325`, `8:181..205`, `8:421..429`, `8:473..519`) di Figma telah di-redesign agar **warna hidup (tidak pucat/mati)**, **100% muat tanpa terpotong**, dan **UX instan dipahami pemain**:

### A. `TURTLE RACE` (`RacePrep` — `14:14574` s/d `14:14992`)
1. **Perbaikan UX & Tata Letak (Zero Clipping):**
   - **Panel Kiri (`StagePanel`):** Tinggi tiap kartu Stage dipadatkan dari `84px` menjadi `62px` (`itemSpacing = 7`) dengan pita atas `WorldHeaderRibbon` (`🏆 WORLD 1 · ★ 9 / 15 MEDALS`). Seluruh 5 stage utama (`Stage 1-1` s/d `Stage Boss 1`) langsung terlihat utuh tanpa terpotong:
     - `Stage 1-1..1-3` (Cleared): Emerald-Lime 3D Jelly (`✓ STAGE 1-1 · ★★★` + urutan lintasan `🌿 Land ➔ 🌊 Water ➔ 🐸 Semi`).
     - `Stage 1-4` (Selected): Sunburst Gold 3D Jelly (`★ STAGE 1-4 · SELECTED`).
     - `Stage Boss 1`: Royal Amethyst Purple 3D Jelly (`👑 STAGE BOSS 1`).
   - **Pita Urutan Estafet (`RelayHeaderRibbon` di atas `OrderedTeamSlots`):**
     - Pita Midnight-Navy (`#1A3B63 → #0E223B`, `28px` tinggi) bertuliskan:
       `🏁 STAGE 1-4 RELAY TRACK: [1] 🌿 LAND START ➔ ⚡ QTE ➔ [2] 🌊 WATER ➔ ⚡ QTE ➔ [3] 🐸 SEMI FINISH`
     - Menjelaskan secara instan bahwa setiap balapan terdiri dari **3 Leg Estafet berurutan** yang dipisahkan oleh *Quick-Time Event (QTE)*.
   - **3 Kartu Tim Estafet (`OrderedTeamSlots` — `144px` tinggi, Warna Semantik Medan):**
     - `Slot 1 (Leg 1 · Land)`: Kartu **Leaf-Lime** (`#F2FFE8 → #BDF788 → #5CE024`, Lip `#168A1E`) + pita `🌿 LEG 1 · LAND [✓ +25% SPD]` + panggung gelap `#163B24 → #0B2113`.
     - `Slot 2 (Leg 2 · Water)`: Kartu **Ocean-Cyan** (`#E8FBFF → #85E8FF → #19A8F5`, Lip `#0852A8`) + pita `🌊 LEG 2 · WATER [✓ +25% SPD]` + panggung gelap `#12345E → #091C36`.
     - `Slot 3 (Leg 3 · Semi)`: Kartu **Tropical-Teal** (`#EAFFF8 → #85FFE0 → #14C9A8`, Lip `#086B5E`) + pita `🐸 LEG 3 · SEMI [✓ +25% SPD]` + panggung gelap `#103D3D → #072224`.
   - **Baris Aksi & Tab Filter Semantik (`36px` & `34px`):**
     - Tombol `⚡ AUTO BEST TEAM` (Sunburst Gold) & `🎯 PRACTICE QTE` (Royal Azure).
     - Tab filter dengan warna medan: `★ ALL TURTLES` (Gold), `🌿 LAND` (Lime), `🌊 WATER` (Cyan), `🐸 SEMI` (Teal).
   - **Grid Koleksi Kura-Kura (`TurtleGridRow` — `164px` tinggi, 100% Terlihat Utuh):**
     - Karena tinggi `OrderedTeamSlots` dipadatkan dari `230px` ke `144px`, seluruh baris pertama berisi 5 kartu kura-kura (`Common`, `Uncommon`, `Rare`, `Epic`, `Legendary`) kini **100% terlihat utuh** di dalam layar lengkap dengan **Dark Midnight Showcase Stage**, **Rarity Badge 3D**, dan stat **`⚡ SPD 120 · ❤ STA 100`**.
   - **Footer CTA (`🏁 START RACE!`):** Emerald-Lime 3D Jelly Bar penuh (`#88FF2E → #2BD130 → #109424`, Lip `#096116`).

### B. `DAILY TASKS` (`Tasks` — `14:12099` s/d `14:12201`)
1. **3 Kartu Misi 100% Muat Tanpa Scroll (`132px` tinggi per kartu):**
   - Pita atas `ResetTimerRibbon`: `⏱ DAILY RESET IN 17:39:38 · ★ 1 / 3 QUESTS READY TO CLAIM!`.
   - **Quest 1 (Selesai / Siap Klaim):** Kartu **Sunburst Gold** (`🏆 MENANGKAN 3 BALAPAN`), bar progres hijau penuh `100%`, tombol **`✓ CLAIM!`** (Emerald-Lime).
   - **Quest 2 (50% Progres):** Kartu **Ocean-Cyan** (`🥚 TETASKAN 2 TELUR KURA-KURA`), bar progres biru `50%`, tombol **`1 / 2 · GO!`** (Royal Azure).
   - **Quest 3 (64% Progres):** Kartu **Royal Amethyst Purple** (`⚡ TEMPUH JARAK 500 STUDS`), bar progres ungu `64%`, tombol **`320 / 500`** (Amber-Gold).

### C. `UPGRADE TURTLE` (`Merger` — `14:10454`) & `SELL` (`14:3391`)
1. **Penggantian Kotak Rumus Matematika Menjadi Panggung Fusi (`124px` tinggi):**
   - Mengganti teks rumus developer (`"25 × tier4 × duplicates2 · rarity unchanged"`) dengan **3D Sunburst Gold Fusion Pedestal**:
     - Judul: `⚡ FUSION UPGRADE READY · SOFTSHELL VELVETSKIMMER`
     - Ringkasan Manfaat: `🔥 Fuse ×2 Duplicates ➔ ⚡ +200 SPEED XP! (SPD Lv.1 ➔ Lv.3 · Best Turtle Kept)`
     - Panggung gelap `#2E1654 → #14082B` di tengah kartu.
2. **Grid 6 Kartu Kura-Kura (`TurtleGridRow` — `192px` tinggi) & Tombol Footer:**
   - Seluruh 6 kartu kura-kura di bawahnya tampil utuh 100% dengan **Dark Midnight Showcase Stage** sesuai rarity masing-masing.
   - 3 Tombol Footer: `🔥 FUSE DUPLICATES!` (Emerald-Lime), `✓ SELECT ALL DUPES` (Royal Azure), dan `⚡ AUTO FUSE BEST` (Sunburst Gold).

---

## 8. Checklist Verifikasi (Wajib Lulus)

- [ ] Tidak ada error/warning di Output Roblox Studio saat Play Solo.
- [ ] Semua nama Instance utama (`TopFrame`, `ProfileContainer`, `CollectionButton`, `PlayerName`, `Currencies`, `CoinsPill`, `CoinsAmount`, `GemsPill`, `PearlsAmount`, `StreakPill`, `StreakAmount`, `LeftFrame`, `SHOPButton`, `TURTLESButton`, `TASKSButton`, `TasksClaimBadge`, `RightNav`, `TRADEButton`, `REWARDButton`, `SETTINGSButton`, `BottomFrame`, `AreaText`, `Center`, `HOMEButton`, `TRACKButton`, `UPGRADEButton`) tetap ada.
- [ ] Semua tombol dan kartu menampilkan 3D Bottom Lip + Raised Cushion Face (`InnerRim`) + Upper Glossy Dome (`GlossCap`) + `#142E47` Navy Border + **Dark Midnight Showcase Stage** sesuai Figma `27:26154`, `14:5166`, `14:12507`, `14:14574`, `14:12099`, dan `14:10454`.
- [ ] Tidak ada warna coklat; tombol Close menggunakan icon 3D Vivid Ruby-Crimson (`TR_Toony_Icon_Close.png`) dan Day 7 menggunakan `TR_Toony_Icon_GrandPrizeChest.png`.



