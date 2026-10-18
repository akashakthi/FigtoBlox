# FigBloxUI + Framewisp → arah FigtoBlox

Diperiksa 18 Oktober 2026. Perbandingan produk berdasarkan dokumentasi resmi, bukan benchmark langsung. “Gabungan” di sini berarti menyusun workflow FigtoBlox dari kebutuhan yang berguna pada kedua produk; tidak memakai backend atau autentikasi mereka.

## Kelebihan dan kekurangan

| Plugin | Kelebihan terdokumentasi | Kekurangan / batas terdokumentasi |
|---|---|---|
| **FigBloxUI** | Pilihan ZIP, Code dan Live; ZIP tanpa login Roblox. Structure/diagnostics, mode artwork Automatic/Separate/Preserve, layout native, mixed-style RichText, serta upload personal/group. | Sebagian mask, blur, blend dan gradient harus diraster atau diaproksimasi. Preserve layers menambah instance/gambar dan waktu kirim. Perubahan versi dapat mengubah nama/hierarki. Live/Code perlu login; tersedia trial 14 hari. |
| **Framewisp** | Live update in-place mempertahankan tambahan script/object; receipt Studio, tag interaksi, live data, effects, UI Tools dan arah Roblox → Figma. | Font tidak dikenal dapat menjadi gambar kecuali override editable. Efek memerlukan tes Play. Auto-sync/effects/data dibatasi paket; Free 5 konversi/hari dan 15 gambar/desain. Kedua panel perlu terbuka untuk Live; trial 7 hari. |

Sumber FigBloxUI: [Getting Started](https://figbloxui.dev/getting-started/), [Supported Features](https://figbloxui.dev/supported-features/). Sumber Framewisp: [Documentation](https://framewisp.com/docs). Batas paket bisa berubah; tabel ini bukan hasil uji perbandingan kualitas/performa.

## Yang digabungkan dalam FigtoBlox

| Kebutuhan | Penerapan lokal | Status bukti |
|---|---|---|
| Preview struktur sebelum kirim | Exporter yang sama menghasilkan blueprint + diagnostics lewat `figtoblox_preview` | Lulus simulasi dan fixture live 5 node |
| Native UI + raster artwork | Memakai `convertNode` existing; mode hybrid/editable/visual diteruskan ke exporter | Belum berarti setara seluruh mode artwork FigBloxUI |
| Update berdasarkan identitas | Memakai importer existing dengan `FigmaNodeId` / `FW_Owned` | Root/label/custom LocalScript terbukti bertahan pada update teks live; bukan merge properti tiga arah |
| Kirim langsung dan tahu hasilnya | MCP → HTTP bridge → satu receiver Studio; receipt `pending/applied/failed/superseded` | Lulus tes routing simulasi serta import/reimport live dengan ACK applied |
| AI inspect/edit/screenshot Figma | Tool MCP melalui panel exporter FigtoBlox | Roundtrip, pembuatan frame uji, edit teks dan screenshot live berhasil |
| Instalasi lintas AI client | MCP stdio + skill yang sama untuk Codex dan Hermes | Konfigurasi lokal dipasang; lihat laporan testing |
| Gambar lokal/auto-upload | Pipeline Open Cloud existing, upload eksplisit dari MCP; default simpan lokal | Upload/cache/Decal ke Image dan drift tampil di Play. Fixture achievement terbaru memuat 28/28 gambar; fetch HTTP 502 merupakan checkpoint fixture awal. Ini bukan jaminan izin/rendering semua asset di setiap game. |

## Batas yang masih nyata

- Ini fondasi konektor yang menyatukan pipeline existing, bukan implementasi seluruh fitur dua produk sekaligus.
- Mode visual existing belum menjamin seluruh screen identik dengan Figma. Font, rich text, mask, multi-fill dan layout kompleks tetap perlu fixture/QA tersendiri.
- Build baru mendukung beberapa file Figma lewat sesi/antrean terpisah dan batch edit. Pilih canonical documentKey/sessionId; plugin lama perlu reload. Batch bukan transaksi atomik lintas dokumen. Lihat [panduan multi-file](MULTIFILE_FIGMA.md).
- Receiver Studio dipilih eksplisit; ID berubah saat plugin dimuat ulang. Jika ada banyak Studio, identifikasi place sebelum memilih ID.
- Receipt mengonfirmasi apply oleh importer, bukan screenshot fidelity, interaksi Play, responsive reflow, Undo, atau pemeliharaan semua properti manual.
- Riwayat receipt terbatas 500 item dan hilang saat bridge restart. Blueprint yang tersimpan tidak otomatis dipulihkan sebagai antrean Live.

Hasil konektor awal: [MCP_VERIFICATION.md](MCP_VERIFICATION.md). Lanjutan Scale/Offset, tiga kebijakan resize, motion, upload dan tes Play: [RESPONSIVE_MOTION_VERIFICATION.md](RESPONSIVE_MOTION_VERIFICATION.md). Layout kompleks, perangkat fisik, reflow breakpoint dan kesetaraan semua fitur kedua produk tetap belum dibuktikan. Adapter gameplay dan gaya TurtleRace tetap pilihan project tujuan.
