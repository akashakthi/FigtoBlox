# FigtoBlox — Responsive sizing, motion preview dan animated export

Tanggal: 18 Oktober 2026, Asia/Jakarta.

Status: **Implementasi dan verifikasi otomatis/Play lokal selesai, 18 Oktober 2026.** Source Scale/Offset, tiga resize policy, sembilan preset, preview panel, runtime, library artwork dan skill sudah dibuat. Batas QA perangkat fisik dan render tercatat di [panduan terkini](RESPONSIVE_MOTION_GUIDE.md) dan [laporan verifikasi](RESPONSIVE_MOTION_VERIFICATION.md). Isi checkpoint/draft di bawah dipertahankan sebagai konteks rencana awal; jangan menganggap catatan sebelum implementasi sebagai status terkini.

Tambahan yang juga diotorisasi: UI Resources privat (977 unduhan), skill UI game dari sumber pilihan UI UX Pro Max/taste-skill dengan MIT notices, remake achievement di Figma memakai layout/control native dan artwork dekorasi yang digenerate (bukan crop screenshot), serta multi-file Figma/batch edit. Native Figma reactions tetap memerlukan adapter presentasi spesifik saat masuk Roblox. [Multi-file](MULTIFILE_FIGMA.md) sudah lolos tes dua dokumen; [fixture achievement](../fixtures/achievement/README.md) selesai diuji: 12 pemeriksaan Play + klik Back, 28/28 gambar termuat, rev 4 applied. Suite otomatis akhir 25 tes lulus. Batas perangkat fisik, reflow otomatis dan pixel parity tetap tercatat di laporan verifikasi.

## 1. Hasil yang dituju

Pengguna bisa memilih **Scale atau Offset**, memakai artwork/texture dari UI Resources atau asset Figma yang sudah dimiliki, memilih animasi beserta parameternya, melihat gerakannya dalam panel plugin Figma, lalu mengirim desain ke Roblox dengan layout dan perilaku yang sesuai.

Alur target:

```text
Artwork di Figma + pilihan sizing + preset/parameter animasi
  → preview interaktif dalam panel FigtoBlox
  → blueprint + asset manifest + motion specification
  → bridge lokal / JSON / MCP
  → importer Studio + runtime animasi internal
  → verifikasi saat Roblox Play
```

Prinsip utama: preview dan runtime membaca **spesifikasi gerak yang sama**. Artwork, layout dasar dan gerakan dipisahkan agar hover/tween tidak menimpa posisi hasil layout atau nilai data game.

## 2. Temuan referensi dan batas kesimpulan

- **UI Resources** merupakan katalog resource/texture/effect/tool. Homepage dan docs yang diperiksa belum menetapkan API impor atau kontrak tween yang dapat langsung dipakai FigtoBlox. Mulai dari aset yang pengguna pilih/import ke Figma; integrasi katalog otomatis menyusul setelah format, akses dan ketentuan resource tertentu diketahui. [UI Resources](https://ui-resources.com/), [Docs](https://ui-resources.com/docs).
- **Framewisp** mendokumentasikan tag efek dan demo animasi; dokumentasinya menyebut preview palet di kanvas bersifat statis, sedangkan gerak berjalan di demo dan Roblox Play. Gunakan ini sebagai referensi workflow, tanpa menganggap ada koneksi resmi ke UI Resources. [Framewisp Docs](https://framewisp.com/docs).
- Roblox menyediakan tween posisi, ukuran, rotasi, warna dan transparansi, termasuk sequence. Dukungan properti ini tidak otomatis menjamin render preview browser identik dengan Roblox. [Roblox UI animation](https://create.roblox.com/docs/ui/animation).
- Scale menyatakan proporsi ukuran parent; Offset menyatakan piksel. Pemilihan unit tidak dengan sendirinya membuat kolom/tab melakukan reflow. [Roblox sizing](https://create.roblox.com/docs/ui/position-and-size).

Belum ada benchmark perbandingan produk atau pengujian asset UI Resources tertentu. Pemilihan resource pertama menjadi bagian fixture, bukan asumsi semua resource dapat diimpor/dianimasikan dengan cara yang sama.

## 3. Kondisi repository dan checkpoint saat ini

| Bagian | Yang sudah ada | Pekerjaan yang masih diperlukan |
|---|---|---|
| MCP | Inspect/edit/capture Figma, preview, kirim dan receipt Studio | Memperluas tool hanya setelah kontrak motion stabil |
| Exporter | Konversi native/raster, parser beberapa tag efek (`spin`, `float`, `shiny`, `pulse`, dll.) | Audit parameter dan mapping ke runtime; tag tidak membuktikan preview bekerja |
| Importer | Rekonsiliasi node, generated runtime, beberapa efek existing | Hindari dua penulis untuk efek/properti yang sama; tambah adapter motion yang teruji |
| Preview Figma | Struktur dan diagnostics | Belum ada player tween dengan timeline/parameter yang terbukti setara runtime |
| Scale/Offset | Draft radio toggle Figma, `sizingMode` blueprint/MCP, branching importer dan corner conversion | Review geometri, regression tests baru, pengujian live kedua mode dan packaging yang cocok |

Checkpoint draft sizing:

- File yang disentuh: `figma-plugin/src/code.js`, `figma-plugin/ui.html`, `figma-plugin/dist/code.js`, `schema/blueprint.schema.json`, `mcp-server/tools.mjs`, `studio-plugin/src/init.server.luau`, serta build `dist/FigtoBlox.rbxm`.
- Build Figma dan Rojo lulus; 12 tes konektor existing masih lulus. **Belum ada bukti test khusus sizing baru atau UI toggle live.**
- Importer kini membaca `sizingMode`; draft explicit Scale memakai artboard/canvas sebenarnya, sedangkan payload tanpa field menjaga jalur placement lama. Draft Offset memakai koordinat piksel artboard.
- Draft juga mengubah normalisasi corner. Audit dampaknya pada payload lama sebelum dianggap kompatibel.
- Runtime plugin yang sedang terbuka dan file plugin yang sudah terpasang dapat berbeda dari artifact draft. Selesaikan milestone sizing sebelum meminta pengguna memuat ulang/pasang artifact sebagai hasil final.
- Jangan mengulang implementasi dari nol, menghapus draft, menjalankan generator desain lama, atau menganggap draft sudah dikirim dan diterima Studio.

## 4. Milestone 0 — selesaikan kontrak Scale/Offset

Pilihan di Figma: segmented toggle **Scale | Offset**, terpisah dari pilihan Native/Hybrid/Visual dan dari resolusi raster PNG.

| Mode | Kontrak target |
|---|---|
| Scale | `Size` dan `Position` relatif terhadap parent yang benar; root menggunakan artboard sumber. Bila seluruh frame berdiri sendiri, canvas frame menjadi referensinya. Proporsi desain dipertahankan. |
| Offset | Ukuran/posisi dalam piksel desain tetap; root menggunakan koordinat artboard. UI dapat melampaui layar yang lebih kecil dan tidak dijanjikan mengecil otomatis. |

Review sebelum final:

- Tetapkan perilaku root **Fit & centre** versus **Exact artboard** pada kedua mode. Pastikan label UI menjelaskan hasil, terutama root Offset yang tetap di koordinat desain.
- Satu `sizingMode` ikut melalui JSON, bridge dan MCP; reimport mengubah mode pada node yang sama. Blueprint lama punya fallback yang eksplisit dan tidak mengambil state impor sebelumnya.
- Periksa nested frame, anchor/rotation, teks, corner, stroke, padding, list/grid dan scrolling canvas. Kode scrolling existing memiliki penjelasan denominator yang tidak konsisten: buktikan terhadap engine dengan fixture, jangan menyalin komentar sebagai kebenaran.
- Periksa dua UI dengan mode berbeda dalam satu place: deferred scaler/runtime tidak boleh memakai global mode dari import terakhir.
- Tetapkan batas world UI secara terpisah; draft Offset menolak BillboardGui. SurfaceGui memakai canvas desain dan perlu fixture sendiri.
- Pemilihan tersimpan di plugin, kembali benar setelah reopen, dan payload preview sama dengan payload export.

Acceptance:

- Scale/Offset dapat dipilih di panel dan terlihat pada blueprint.
- Pada ukuran parent acuan, kedua mode menempatkan child sesuai desain dengan toleransi awal 1 px.
- Pada parent 960×540 dan 640×360, Scale berubah proporsional; Offset mempertahankan piksel. Lanjutkan pemeriksaan viewport 1920×1080, 1440×900, 844×390 dan 390×844.
- Pergantian Scale → Offset → Scale lewat Live Sync menjaga instance dan custom script serta tidak menumpuk aspect constraints/scaler.
- Label teks muat sesuai fixture; mode ukuran tidak menghidupkan kembali bug `FigmaTextW` yang memakai lebar container sebagai lebar tinta.

## 5. Milestone 1 — motion specification dan preset kecil

Mulai dari preset yang bisa dicoba tanpa asset tambahan:

| Preset | Trigger | Parameter inti |
|---|---|---|
| Button hover/press | Hover, press, release; focus/activate untuk gamepad/touch sesuai kontrol | Scale tujuan, durasi, easing |
| Modal pop/fade | Show / Hide | Scale awal/akhir, opacity, durasi, delay |
| Slide | Show / Hide | Arah, jarak, unit, durasi |
| Float | Idle | Amplitudo, sumbu, periode |
| Spin | Idle | Derajat/detik, arah |

Shine/glint, drifting texture, gradient flow dan beams menjadi milestone berikutnya setelah satu preset end-to-end stabil. Efek 3D/card tilt, particles kompleks, shader atau konversi arbitrary Lottie/CSS berada di scope terpisah.

Usulan kontrak awal, masih perlu direview sebelum mengubah schema produksi:

```json
{
  "motionVersion": 1,
  "motions": [
    {
      "id": "buy-hover",
      "targetNodeId": "12:345",
      "preset": "buttonScale",
      "trigger": "hover",
      "durationMs": 150,
      "delayMs": 0,
      "easing": { "style": "Quad", "direction": "Out" },
      "parameters": { "scaleTo": 1.04 },
      "repeatCount": 0,
      "reverses": false
    }
  ]
}
```

Keputusan kontrak:

- Node ID, bukan nama, menjadi target. Spec disimpan sebagai metadata plugin per node; nama tag tetap menjadi shorthand kompatibilitas.
- Unit waktu seragam milidetik pada spec; adapter Roblox mengonversi ke detik tepat satu kali. Translasi menyatakan unit (`designPx` atau `parentFraction`) dan referensinya.
- Validasi preset, properti yang boleh digerakkan, rentang parameter dan target. Simpan data deklaratif; source script resource eksternal tidak dieksekusi oleh importer.
- Payload tanpa motion tetap berfungsi. Tentukan negosiasi versi: importer yang tidak mendukung motion baru memberi pesan/warning yang jelas, bukan gagal diam-diam.
- Jika satu node memiliki legacy tag dan motion untuk efek sama, satu adapter menormalisasi dan menentukan prioritas. Jangan menghidupkan kedua runtime sekaligus.

## 6. Milestone 2 — preview di panel plugin Figma

Preview utama berada **di panel plugin**, sehingga desain sumber tidak perlu diubah setiap frame.

Kontrol yang direncanakan:

- Pilih node dan preset; edit durasi, delay, easing, repeat/reverse serta parameter preset.
- Play, Pause, Stop/Reset; scrub posisi waktu; simulate Hover/Press/Show/Hide.
- Pilih ukuran preview dan Scale/Offset. Tampilkan static baseline, gerakan dan status unsupported secara jelas.
- Simpan parameter ke metadata saat Apply; refresh preview dari node yang dipilih. Preview sementara tidak mengubah hierarchy, layer names atau nilai desain sumber.

Implementasi preview harus mempertahankan target sebagai subtree: snapshot satu frame penuh tidak cukup untuk menggerakkan tombol secara terpisah. Gunakan representasi scene native untuk elemen yang didukung dan PNG per artwork yang perlu diraster. Tunjukkan bila mask/blend/font menyebabkan pendekatan visual berbeda.

Satu clock `requestAnimationFrame` untuk semua efek aktif di panel. Stop ketika panel disembunyikan/target berganti; dispose snapshot/texture yang tidak lagi dipakai. Tidak melakukan re-export PNG dari Figma pada tiap frame animasi.

Preview di canvas atau native Present boleh ditambahkan kemudian sebagai fitur tersendiri. Jangan menyebut preview panel sebagai bukti Figma prototype dan Roblox runtime sama persis.

## 7. Milestone 3 — export dan runtime Roblox

- Blueprint membawa motion spec dan hubungan asset/target. Bridge meneruskan data serta upload/cache existing; bridge tidak menentukan gerakan secara terpisah.
- Importer menambahkan runtime internal yang versioned dan hanya menghubungkan preset yang didukung.
- Gunakan satu ownership/composition policy: layout menulis baseline; hover/press mengubah faktor `UIScale` khusus efek; float/slide memakai transform visual relatif baseline. Pilih wrapper hanya jika tidak merusak layout, referensi node atau custom child.
- Cegah konflik dengan `FW_Scale` untuk font, runtime button FX existing, CanvasPosition dan UIListLayout/UIGridLayout. Tentukan satu penulis per properti fisik; resolver menggabungkan channel yang kompatibel.
- Gunakan TweenService untuk transisi yang cocok dan update terpusat untuk loop yang membutuhkannya. Hindari koneksi RenderStepped/timer baru pada setiap node.
- Hide, destroy, reimport dan respawn membatalkan tween/koneksi yang sudah tidak relevan. Reduced motion mematikan gerakan dekoratif sambil menjaga feedback state.
- Sinkronisasi motion memperbarui config pada node yang sama. Tag/spec yang dihapus menghentikan efek dan mengembalikan baseline yang dimiliki efek, tanpa menghapus custom script.
- Adapter ke gameplay hanya menampilkan data atau memanggil hook existing; server tetap mengatur transaksi, reward dan persistence.

## 8. Milestone 4 — resource artwork dan efek lanjut

Mulai dengan satu texture transparan dan satu icon yang pengguna pilih dari UI Resources, lalu diimpor ke Figma melalui workflow asset yang tersedia. Catat sumber, creator, ketentuan penggunaan yang tersedia, hash asset dan parameter export; jangan menganggap label gratis memberi izin redistribusi seluruh katalog.

Efek lanjutan:

- Shine/glint pada artwork terpisah di atas/di dalam clip yang sesuai.
- Drift texture memakai tile dan arah/kecepatan yang dinyatakan jelas.
- Gradient flow dengan subset warna/stops yang didukung.
- Beam/formation memakai batas jumlah elemen, recycle dan fallback ketika budget terlampaui.

Uji alpha, clipping, ZIndex dan asset ownership/moderasi. Jika suatu resource berisi video/spritesheet/format animasi lain, buat adapter format tersendiri setelah contoh nyata diperiksa. Fitur bookmark/katalog/search website di panel bukan prasyarat milestone awal.

## 9. Pengujian dan bukti selesai

| Area | Pemeriksaan |
|---|---|
| Sizing | Unit dan denominator, root/child, scrolling/list/grid, pergantian mode, payload lama dan dua mode dalam satu place |
| Motion schema | Target hilang, versi asing, parameter invalid, legacy tag versus spec, serialisasi tanpa perubahan nilai |
| Easing | Bandingkan sampel t=0/0.25/0.5/0.75/1 dengan `TweenService:GetValue`; mulai Linear/Quad/Sine. Target toleransi numerik 1e-4; subset lain ditetapkan setelah diukur |
| Preview | Play/Pause/Reset/scrub, pergantian selection, alpha/clip, ukuran panel kecil, baseline tidak berubah |
| Roblox Play | Hover/press/release, show/hide, idle, touch/gamepad, reduced motion, cancel/destroy/respawn |
| Reimport | Node identity dan custom script terjaga; mengubah/menghapus motion tidak meninggalkan koneksi/runtime ganda |
| Asset | Satu resource nyata, gambar transparan, cache hit, owner, pending/failed moderation dan manual mapping |
| Beban | Ukur node/efek aktif, jumlah koneksi, export time, frame time dan memory sebelum menetapkan budget final |

Lakukan setiap milestone pada fixture bernama sendiri. Uji otomatis berbeda dari plugin live, screenshot edit berbeda dari Play, dan emulator berbeda dari perangkat fisik. Simpan ledger/evidence serta keterbatasan pada laporan verifikasi baru; jangan menimpa bukti pengujian konektor sebelumnya.

Definition of done awal: **toggle sizing teruji + satu preset button + satu preset modal** berhasil pada preview panel dan Roblox Play dari spec yang sama, termasuk reimport tanpa kehilangan custom child. Efek/katalog lanjut tidak otomatis masuk syarat MVP.

## 10. Pembagian implementasi dan rekomendasi model

**Sol cukup untuk tahap sekarang.** Kerjakan satu milestone kecil per sesi dengan acceptance yang konkret: sizing → motion spec → satu preset preview → runtime → reimport.

Gunakan **Astra untuk review terarah** bila ditemukan konflik transform/layout, perbedaan easing yang sulit dilacak, schema compatibility yang kompleks, atau audit runtime/reimport lintas efek. Astra mendukung pekerjaan reasoning/coding yang kompleks menurut [dokumentasi resminya](https://developers.openai.com/api/docs/models/gpt-6-astra); pembagian peran ini merupakan rekomendasi untuk project ini, bukan hasil benchmark Sol versus Astra pada FigtoBlox.

Rekomendasi praktis: **tetap Sol**, gunakan reasoning High untuk implementasi dan testing. Jika butuh Astra, berikan source/fixture/evidence masalah spesifik untuk audit. Tidak perlu memindahkan seluruh pekerjaan atau memakai model paling berat pada setiap perubahan.

## 11. Instruksi melanjutkan

1. Baca plan ini, README, `docs/MCP_VERIFICATION.md` dan source terkini. Pertahankan checkpoint draft sizing.
2. Mulai Milestone 0; jangan langsung membuat katalog dan semua efek sekaligus.
3. Setelah sizing teruji, kunci motion spec dan satu preset pembuktian. Tetapkan daftar file/modul baru berdasarkan hasil audit runtime existing, agar fitur baru tidak terus memperbesar importer monolitik.
4. Perluas MCP dan skill Codex/Hermes setelah fitur dasarnya tersedia, agar tool tidak menjanjikan operasi yang belum bisa dilakukan.
5. Pengguna kemudian menyetujui implementasi seluruh scope plan, menambahkan skill Juice Rulebook, library UI Resources untuk repo privat, serta opsi ukuran 1:1/constraint. Batasnya tetap fixture/project ini; tidak mengotorisasi commit, push, publikasi, atau perubahan game lain.
