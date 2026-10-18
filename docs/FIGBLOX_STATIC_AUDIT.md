# Audit FigBloxUI vs FigtoBlox

Tanggal: 18 Oktober 2026. Scope: riset statis; tidak mengubah implementasi atau menjalankan plugin referensi.

## Bukti dan batas audit

- Input pengguna: `C:/Users/akama/AppData/Local/Roblox/8499329506/InstalledPlugins/136885246093701/15242868978548/Figblox.rbxm`, 916.538 byte.
- SHA-256: `e0d1d754c21e51c681ed2e77959c0663e29c08597267e4c93e060a66193759e4`.
- Decode chunk LZ4, lalu baca properti Name/Source: 423 instance, terdiri dari 37 Folder, 385 ModuleScript, dan satu Script. Total 386 source, 2.531.467 byte; banyak di antaranya dependensi React, bukan fitur produk.
- `Constants` menyatakan Studio plugin `3.0.0`. Dokumentasi resmi membahas Figma v63 / Studio 3.0.0. Kesamaan versi bukan bukti seluruh kasus bekerja.
- Ekstraksi lokal ada di `reference/figblox/`, sudah tercakup ignore repository. Source referensi tidak disalin ke implementasi kita.
- Binary ini berisi sisi Studio. Algoritma exporter Figma dan pemrosesan server tidak tersedia di dalamnya. Klaim tentang keduanya dibedakan dari bukti importer.
- Tidak ada benchmark atau perbandingan ekspor langsung pada frame yang sama dalam audit ini.

## Auto Layout dan sizing

Menurut [Naming Convention](https://figbloxui.dev/naming-convention/), Figblox memetakan layout Figma ke list/grid, mendeteksi susunan kartu tertentu, serta membaca Prototype Overflow. Di FigtoBlox saat ini:

| Area | Status kita | Gap / implikasi |
|---|---|---|
| Auto Layout H/V sederhana | Ada `UIListLayout`, alignment, gap, padding | Sudah ada; bukan fitur baru yang perlu ditambahkan dari nol. |
| Grid/Wrap Figma otomatis | Belum | Grid memerlukan tag `_grid`; Wrap memakai posisi hasil ukur. Belum otomatis membentuk grid yang mengatur item baru. |
| Grid dari kartu manual | Belum | Tidak ada inferensi pola kartu berukuran sama. |
| Prototype Overflow | Belum dibaca exporter | Scroll harus memakai tag/override. Arah disimpulkan dari overflow geometri, bukan pilihan Prototype. |
| Hug contents | Belum diekspor sebagai `AutomaticSize` | Ukuran hasil desain tersimpan, tetapi tidak ada kontrak pertumbuhan container mengikuti isi. |
| Fill container / space-between | Sebagian | Fill dipetakan ke STRETCH; belum ada distribusi ruang setara Auto Layout flex. Space-between memakai posisi hasil ukur. Paritas Fill Figblox sendiri belum dibuktikan dari exporter. |
| Auto Layout + absolute child | Ada fallback posisi | Keduanya memiliki batas reflow; milik kita menonaktifkan native list ketika menemukan child ABSOLUTE. |
| Scroll dinamis | Sebagian | Importer punya jalur list/grid; exporter memilih CanvasSize tetap saat isi overflow dan tidak mengirim seluruh metadata jalur grid-scroll. Jangan menganggap semua daftar otomatis tumbuh. |

Temuan binary penting: `OffsetToScale` baris 1553–1558 dan 2282–2287 menonaktifkan `AutomaticSize` pada GuiObject dalam Scaled. `ImportProcessor` baris 2094 memanggil normalisasi itu. Jadi [dokumentasi Hug → AutomaticSize](https://figbloxui.dev/supported-features/) tidak berarti Hug tetap dinamis dalam setiap mode. `AutomaticCanvasSize` untuk scroll adalah kebijakan terpisah.

`ViewportAdapter` juga menyatakan Offset/WYSIWYG memakai snapshot dengan UIScale statis, tanpa listener viewport. Jangan menjadikan semua mode Figblox contoh responsive runtime yang sama.

## Fidelity dan editability

[Changelog v63](https://figbloxui.dev/changelog/) membahas perbaikan fill/stroke berlapis, artwork, glow, dan teks. Perbedaan yang terlihat pada source kita:

| Area | Status kita / kekurangan |
|---|---|
| Beberapa fill/stroke | Exporter mengambil fill tertentu dengan `find()` dan hanya `strokes[0]`; urutan beberapa lapisan belum direkonstruksi. |
| Mixed-style text | Satu FontFace/TextSize per node; belum membaca styled runs untuk RichText. Importer dan schema sudah menerima RichText. |
| Detail typography | LineHeight tersedia di importer tetapi belum dikirim exporter; case, decoration, truncation dan auto-resize belum dikonversi lengkap. |
| Mask editable | CanvasGroup ada untuk group opacity, tetapi belum ada konversi mask Figma menjadi carrier clip dan fallback artwork yang terencana. |
| Blend/blur/gradient non-linear | Belum ada analisis appearance lengkap; fallback PNG saat ini terutama berdasarkan jenis node, image fill, dan tag. |
| Shadow mengikuti siluet isi | UIShadow dasar ada. Belum ada pemisahan shadow artwork dari ikon/teks editable beserta holder agar tidak masuk layout/terpotong. |
| Transform nested | Geometri relatif memakai selisih absoluteBoundingBox, dengan rotation terpisah. Belum ada kontrak affine, pivot dan render bounds selengkap modul GeometryContract/GeometryLock referensi. Risiko mismatch, bukan kegagalan yang sudah diuji di semua kasus. |
| Text menjadi PNG atas permintaan | Ada bug statis: `tags.isImage` dihitung, tetapi cabang bake mengecualikan `TEXT`; override image pada teks tidak masuk jalur PNG. |
| Tint mask / PixFix | Belum ada pembuatan mask putih `_gray` atau pemrosesan transparent-edge halo. `ImageColor3` saja tidak menghasilkan tint mask. |
| Circle/ellipse/arc | Tidak ada cabang khusus ELLIPSE dan tipe itu tidak termasuk `isVectorLikeNode`. Risiko lingkaran/arc kehilangan bentuk pada jalur Frame perlu fixture; belum ada pengujian visual dalam audit ini. |
| Corner, gradient dan shadow dasar | Sudah ada, termasuk per-corner dan gradient stroke pertama. Jangan mencatat seluruh kategori sebagai hilang. |

Untuk detail text, fallback dan batas native, lihat [Supported Features](https://figbloxui.dev/supported-features/). Ketersediaan kelas Roblox di importer belum membuktikan exporter memilih dan mengisinya dengan benar.

## Workflow dan keandalan

[How to Use](https://figbloxui.dev/how-to-use/) mendokumentasikan Structure Fix/Reset, pengelolaan gambar, history dan pemilihan elemen. Binary mendukung keberadaan jalur Studio melalui `ImportJsonPage`, `ImageGallerySection`, `ImageHoverHighlight` dan `ImportProcessor`.

| Area | Perbandingan |
|---|---|
| Diagnostics | Kita punya tree/warning, tetapi warning exporter terbatas pada font, PNG dan metadata motion/resource. Belum menjelaskan banyak penurunan fidelity/layout atau menawarkan Fix/Reset scroll. |
| Image manager | Belum ada pengalaman setara gallery, drag mapping, pin highlight, undo assignment dan history payload/aset Figblox. Retry gambar unresolved dan penyimpanan kode terakhir/recent codes kita sudah ada. |
| Class assignment / deteksi tombol | Kita punya override Auto/Button/Image/Scroll/TextBox dan tag sendiri. Belum ada pilihan Figma selengkap ViewportFrame/CanvasGroup/Exclude, atau deteksi tombol dari reaction/nama interaktif sebagaimana panduan Figblox. Dukungan kelas di schema saja bukan jalur authoring yang lengkap. |
| Reimport | Kita sudah reconcile berdasarkan node ID dan melindungi child/script developer. Belum ada workflow konflik Keep Both/Replace/Cancel dan transaksi import/rollback setara referensi. ChangeHistory untuk UI Tools bukan bukti seluruh import atomik. |
| Delivery | Live dan JSON/Code kita sudah ada. Belum ada paket ZIP handoff lengkap yang siap dipakai seperti alur [resmi Figblox](https://figbloxui.dev/). |
| Upload/owner/cache | Kita sudah auto-upload Open Cloud, cache, serta konfigurasi User/Group. Perbedaan OAuth/UX bukan berarti kemampuan upload Group belum ada. |
| Animasi / AI / multi-file | Kita sudah punya motion preview/runtime dan MCP multi-file. Audit ini tidak menemukan bukti setara pada dokumentasi/modul produk Figblox yang diperiksa; bukan klaim bahwa kemampuan itu mustahil atau pasti tidak ada di seluruh produknya. |

## Kesimpulan dan urutan kandidat

Kelebihan Figblox yang paling relevan adalah cakupan konversi dan pengamanan kasus tepi. Banyak kemampuan dasar sudah ada di kita; bottleneck utamanya exporter dan kontrak data lintas exporter–importer.

1. Prioritas awal: kontrak layout yang eksplisit untuk Hug/Fill/Wrap/scroll, diagnostics ketika harus memakai posisi tetap, serta fixture yang memeriksa perubahan isi setelah import.
2. Berikutnya: mixed text, beberapa fill/stroke, transform nested, mask dan shadow. Ini langsung memengaruhi hasil remake UI game yang kompleks.
3. Sesudah fidelity stabil: gallery/history, ZIP handoff dan workflow konflik/rollback.

Target terukur: geometri sesuai pada resolusi acuan, perilaku resize yang jelas, serta bagian yang dijanjikan editable tetap dapat diedit. Scaling proporsional saja tidak menjamin reflow atau kesamaan piksel di semua viewport. Klaim lebih cepat/lebih presisi daripada Figblox memerlukan uji langsung yang belum dilakukan.

## Lokasi source kita yang diperiksa

- `figma-plugin/src/code.js`: tag/override 119–178; modifiers 260–422; geometry 427–443; bake 470–558; text 561–631; container/scroll 634–699.
- `studio-plugin/src/init.server.luau`: modifiers 269–430; properties/scroll/text 445–690; ownership/reconcile mulai 929; UI Tools history mulai 13549.
- `schema/blueprint.schema.json`: kelas dan properti node, termasuk RichText/LineHeight.
- `figma-plugin/ui.html`: struktur/diagnostics, override dan konfigurasi Cloud.
- `bridge-local/server.mjs`: upload, creator User/Group dan cache.
- `docs/FIGBLOX_LAYOUT_REVIEW.md`, README dan skill figtoblox untuk batas fitur yang sebelumnya didokumentasikan, lalu dicocokkan dengan implementasi.

Status akhir audit: hanya laporan ini dan ekstraksi referensi lokal yang dibuat. Implementasi, build, instalasi dan file Figma/Studio tidak diubah.
