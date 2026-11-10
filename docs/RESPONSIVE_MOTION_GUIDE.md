# Scale/Offset, preview motion dan animated export

## Memakai fitur

1. Pilih frame di Figma, buka FigtoBlox. Pilih **Scale** untuk proporsi terhadap artboard, atau **Offset** untuk piksel desain tetap. Pilihan tersimpan di clientStorage. Mode ini terpisah dari Native/Hybrid/Visual dan resolusi PNG.
   Pada Scale, pilih Resize behavior: **Fit proportional**, **Design 1:1 · shrink only**, atau **Figma constraints · fluid**.
2. Buka **Motion**, pilih layer target dan preset. Edit parameter lalu **Apply preset** agar metadata ikut JSON/export. Perubahan parameter sebelum Apply hanya draft preview.
3. **Load artwork** mengambil PNG source; kemudian Play, Pause, Reset, scrub, simulate state dan viewport bekerja di panel tanpa mengubah desain pada setiap frame. Reduced motion tersedia untuk pemeriksaan.
4. Export/Live memakai pipeline bridge yang sama. Importer menambahkan `FigtoBloxMotion` beserta ModuleScript Runtime, Math dan Trove. Uji dalam Roblox **Play**, karena LocalScript tidak berjalan pada screenshot Edit mode.
5. Ganti/hapus preset lalu export ulang. Reimport mempertahankan node dengan FigmaNodeId yang sama dan custom child; runtime milik plugin diperbarui. Blueprints lama tanpa sizingMode mengikuti placement legacy.

## Perilaku sizing

| Pilihan | Hasil |
|---|---|
| Scale | Posisi/ukuran relatif parent yang sesuai. Root memakai ukuran artboard sumber, atau canvas frame bila berdiri sendiri, dengan aspect lock. |
| Offset | Posisi/ukuran piksel desain tetap. Fit & centre menaruh root pada pusat koordinat artboard desain, bukan otomatis mengecilkan ke viewport. Layar kecil bisa memotong UI. |
| Design 1:1 / shrink only | Scale dengan ukuran maksimum sebesar canvas desain; mengecil secara proporsional di viewport lebih kecil. Tidak memperbesar frame 640×360 menjadi seluruh monitor. |
| Figma constraints / fluid | Root mengikuti proporsi artboard terhadap viewport tanpa aspect lock; child mengikuti MIN/MAX/CENTER/STRETCH/SCALE Figma. Ukuran teks, margin dan radius tetap piksel desain. UDims dapat campuran Scale dan Offset. |
| Exact artboard | Bila tersedia screen + place, root memakai pusat frame di artboard tersebut, dalam unit mode terpilih. |

Scale tidak membuat kolom otomatis reflow. Scroll children dinormalisasi terhadap canvas; CanvasSize.Scale terhadap parent ScrollingFrame. Corner explicit Scale berupa radius relatif; Offset berupa piksel. Payload tanpa sizingMode menjaga corner/placement lama. Offset BillboardGui ditolak dengan pesan; world UI perlu QA pada surface/camera tujuan.

Pada constraints, teks/corner/gap tetap piksel. Ini bukan breakpoint otomatis, konversi Hug contents lengkap, atau janji setiap ukuran mobile langsung cocok. Auto Layout sederhana tetap native dengan padding empat sisi; wrap, space-between, mixed absolute children dan scroll memakai geometri terukur pada subset exporter ini. Untuk posisi yang sangat berbeda di mobile, desain variant/breakpoint sendiri masih diperlukan.

## Preset dan batas

| Preset | Kebutuhan/parameter |
|---|---|
| Button hover / press | Target `_button`/Button override; scaleTo, pressScale |
| Button hover tilt | Button; degrees, pressDegrees; rotasi kembali ke sudut desain |
| Spring pop + fade | Show/Hide; scaleFrom, default Spring Out |
| Gentle breathing scale | Idle; amplitude 0–0.15; bisa digabung dengan buttonScale/pop |
| Modal pop + fade | Show/Hide; scaleFrom |
| Slide + fade | Show/Hide; x/y, designPx atau parentFraction |
| Float | Idle; x/y, unit, periode |
| Spin | Idle; degrees per durasi |
| Shine | Idle; opacity dan lebar sweep |
| Drifting texture | Image artwork; translasi tile x/y dan unit |
| Gradient flow | Linear gradient; rotasi gradient |
| Beam formation | Idle; opacity, lebar, jumlah 1–8 |

Waktu spec dalam ms. Easing Linear/Quad/Sine/Cubic/Back/Spring, arah In/Out/InOut. Spring adalah kurva osilasi teredam yang dinormalisasi, bukan integrator fisika dengan momentum. Loop idle mendukung repeatCount -1 (selamanya) atau 0–100 dan reverse. Transisi state tidak repeat/reverse. Batas 8 motion/node dan 128/UI. Channel yang berbenturan ditolak. Native Auto Layout child memerlukan inner content untuk slide/float agar layout dan motion tidak menulis posisi yang sama. UIScale manual yang tidak dimiliki plugin dipertahankan; runtime melewati efek scale dengan warning.

Sejak 1.2, **Recipe** menyediakan Responsive button (spring scale + hover tilt), Panel pop, serta Children cascade (pop berurutan tiap 65 ms, maksimal 32 child langsung). **Preview recipe** hanya membuat draft; **Apply recipe** menyimpan metadata lewat exporter. Recipe mengganti motion sejenis dan mempertahankan efek lain yang kompatibel. Wrapper visual dapat membuat motion source hanya menggerakkan foreground; periksa shadow/artwork pendamping di Play.

Hover/Press/Release dan Show/Hide melanjutkan pose terakhir ketika diinterupsi; Hover tidak mengulang clock efek idle. Entrance Show diulang setelah ancestor ditampilkan kembali. Reduced motion menghapus gerakan dan menyelesaikan state Hide tanpa menunggu delay.

Runtime memakai satu RenderStepped clock per animated UI, channel UIScale `k_motion`, overlay lokal yang terbatas dan cleanup saat owner/screen dihancurkan. Legacy efek dekoratif pada target modern dimatikan agar tidak berjalan dua kali; binding/action gameplay tetap terpisah.

```luau
local screen = script.Parent -- ScreenGui hasil import
screen:WaitForChild("FTB_MotionControl"):Fire("Hide", "12:345")
-- Show, Hover, Press, Release memakai node ID dengan pola yang sama.
screen:SetAttribute("FTB_ReducedMotion", true)
```

Gunakan event untuk exit transition. Menulis Visible=true ketika runtime masih menjaga Visible=true saat exit tidak memicu signal baru. Runtime juga membaca GuiService.ReducedMotionEnabled. Reduced motion mengembalikan pose dekoratif, tetapi state visible/hidden tetap berlaku.

## Artwork UI Resources

**Open UI Resources** membuka katalog di browser. Unduh artwork pilihan sesuai ketentuan resource, pilih Frame/Group tujuan, lalu **Import PNG/JPG** di bagian Resource artwork (maksimal 10 MB). Isi source URL, creator, usage note. Rasio gambar dipertahankan dan ukurannya dibatasi frame tujuan. Metadata provenance ikut blueprint; bridge menghitung hash PNG untuk cache upload.

Ini belum mencakup pencarian katalog otomatis, unduhan berbayar, video, arbitrary Lottie/CSS atau source script resource. Import tidak mengeksekusi script eksternal. Gambar perlu upload Open Cloud atau mapping asset Roblox agar terlihat di game; sukses upload belum menjamin moderasi/izin rendering selesai.

## MCP dan pengujian

`figtoblox_motion_presets` membaca kontrak default. `figtoblox_set_motions` menulis metadata pada node terverifikasi; gunakan list kosong untuk menghapus. Preview/send memakai `sizingMode` eksplisit. Skill yang sama dipasang di Codex dan Hermes.
MCP preview/send juga menerima `layoutPolicy: "fit" | "design" | "constraints"`. Skill `juice-animation` yang diturunkan dari rulebook pengguna ikut terpasang pada kedua client.

```powershell
npm --prefix mcp-server test
node scripts/test-motion-preview.cjs
node scripts/test-figma-bridge-toggle.cjs
node scripts/test-export-review.cjs
rojo build studio-plugin/default.project.json -o dist/FigtoBlox.rbxm
```

Browser test memakai Playwright dari bundled runtime Codex (override `FTB_NODE_MODULES` bila perlu) dan Microsoft Edge headless. Tes Studio terisolasi ada di scripts/test-sizing-studio.luau dan scripts/test-motion-runtime.luau; source server validasi bind hanya 127.0.0.1:8792. Ikuti laporan [verifikasi](RESPONSIVE_MOTION_VERIFICATION.md) untuk bukti dan pemeriksaan yang masih terbuka.

Preview panel memakai renderer DOM subset native dan PNG per artwork. Font fallback, gradient, rounded clipping, strokes, Auto Layout/scrolling dan mask kompleks tetap perlu dibandingkan dengan Figma/Studio; preview tidak membuktikan kesamaan setiap piksel atau perilaku perangkat fisik.
