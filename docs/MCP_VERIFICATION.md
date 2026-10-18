# FigtoBlox MCP — hasil verifikasi

Tanggal: 18 Oktober 2026, Asia/Jakarta. Laporan ini mencatat implementasi dan pengujian lokal, bukan sertifikasi seluruh fitur FigBloxUI/Framewisp.

**Catatan versi:** angka 8 tool dan batas awal di bawah merupakan checkpoint historis. Build terkini memiliki 12 tool, tiga skill, motion/resize dan routing multi-file. Lihat [verifikasi lanjutan](RESPONSIVE_MOTION_VERIFICATION.md) dan [tes dua file](MULTIFILE_FIGMA.md).

## Terpasang

- Codex: `C:/Users/akama/.codex/config.toml`, server `figtoblox`; command dan args absolut, timeout tool 240 detik. `codex mcp get figtoblox` mengonfirmasi enabled/stdio.
- Hermes: `C:/Users/akama/AppData/Local/hermes/config.yaml`, server `figtoblox`. Probe melalui `_probe_single_server` milik instalasi Hermes menemukan **8 tool**.
- Skill `figtoblox` dipasang pada direktori skills Codex dan Hermes; kedua salinan lolos validator skill. Konfigurasi lain dipertahankan dan config yang berubah dibackup oleh installer.
- Plugin Figma dibuild ke `figma-plugin/dist/code.js`; importer Rojo dibuild ke `dist/FigtoBlox.rbxm` dan disalin ke `%LOCALAPPDATA%/Roblox/Plugins/FigtoBlox.rbxm`.
- Bridge lokal berjalan pada loopback `127.0.0.1:8790`. Pengaktifan bridge tidak lagi mengantrekan script restyle HUD secara otomatis.

Daftar tool pada chat yang sudah berjalan mungkin perlu reload integrasi/sesi baru. Pengujian live di bawah memanggil MCP melalui SDK stdio, sementara pengenalan konfigurasi Hermes diuji memakai probe native Hermes.

## Pengujian otomatis

| Pemeriksaan | Hasil |
|---|---|
| `npm --prefix mcp-server test` | **12 lulus** |
| `python scripts/test_install_mcp.py` memakai Python Hermes | **2 lulus** |
| Build plugin Figma | Lulus |
| Build plugin Studio dengan Rojo | Lulus |
| Validasi skill pada Codex dan Hermes | Lulus |

Tes mencakup handshake/list/call MCP stdio, schema/dimensi invalid, penolakan receiver offline, format token yang diterima parser Studio, routing ke receiver tertentu, ACK matching, supersession revisi, expiry, concurrency dan Plugin API simulasi. Installer diuji agar konfigurasi lain tetap sama dan pengulangan tidak mengubah isi config.

## Pengujian live Figma → Studio

Source: [Learn Roblox To Figma — frame uji](https://www.figma.com/design/IB7GdbF5qGpPx1fSVujgr7/Learn-Roblox-To-Figma?node-id=1-2). Frame baru `FigtoBlox_MCP_Test`, node `1:2`, dibuat khusus untuk pengujian. Desain lain tidak diubah.

Target: satu Studio Edit mode, `Place1` yang belum dipublish (`PlaceId = 0`). Tujuan import:

```text
game.StarterGui.Framewisp_Live_FigtoBlox_MCP_Test.FigtoBlox_MCP_Test
```

Hasil:

1. Probe roundtrip membaca dokumen Figma yang benar.
2. Preview menghasilkan **5 node, 0 gambar, 0 warning**: panel, judul, status, tombol dan label tombol.
3. Import pertama mendapat ACK `applied`; hierarchy Studio berisi `Frame`, `TextLabel`, `TextButton` dan modifier native.
4. Teks status di Figma diubah menjadi `Local connector · revision 2`, lalu dikirim ulang. Pemeriksaan ObjectValue membuktikan root dan label tetap instance yang sama.
5. `MCP_DeveloperScript` yang dibuat terpisah di Studio tetap instance yang sama, source utuh dan Disabled. Folder referensi sementara sudah dibersihkan; script sentinel dibiarkan Disabled pada frame uji untuk inspeksi.
6. Screenshot mengungkap teks tombol membesar/terpotong. Penyebabnya metadata `FigmaTextW` memakai lebar container. Exporter kini memakai jalur font-size untuk fixed text box; tes regresi ditambahkan.
7. Setelah fix dan reload exporter, kiriman berikutnya **applied**, semua label muat, dan custom script tetap ada. Receipt terakhir: revisi **3**, seq **4**, transfer `lt_f9342daf429e12c0f9521223e686bb1b37dc519bf8df5f6f`.

Bukti lokal (folder data di-ignore Git):

- `bridge-local/data/mcp-live-test.json`: ledger node, export dan receipt terakhir.
- `bridge-local/data/mcp-live-preview.json`: hasil preview awal.
- `bridge-local/data/mcp-live-figma.png`: screenshot source Figma.
- `bridge-local/data/mcp-live-studio.png`: screenshot Studio setelah perbaikan teks.
- `bridge-local/data/mcp-preservation-result.json`: hasil pemeriksaan identitas instance/custom script.

## Batas pengujian

- Visual diperiksa pada satu fixture sederhana di Studio Edit mode. Tidak ada klaim pixel-perfect lintas font, perangkat atau renderer.
- Open Cloud belum dikonfigurasi pada bridge yang diuji; upload, cache gambar, moderasi dan group ownership belum diverifikasi live.
- Play, klik/hover runtime, Undo, layout kompleks, multi-resolusi, beberapa file Figma dan restart/reconnect panjang belum diuji.
- Custom child preservation terbukti untuk kasus update teks ini. Penghapusan/reparent/perubahan kelas node serta konflik properti manual memerlukan fixture tersendiri.
- Source importer terbaru dipaketkan dan dipasang; Studio yang sudah terbuka memuat versi saat proses itu dimulai. Perubahan token lokal tersedia pada reload berikutnya; alur import/update di atas berhasil pada sesi yang terhubung.

Setup dan cara melanjutkan: [MCP_CONNECTOR.md](MCP_CONNECTOR.md). Arah gabungan dan perbandingan produk: [FIGBLOX_FRAMEWISP_COMPARISON.md](FIGBLOX_FRAMEWISP_COMPARISON.md).
