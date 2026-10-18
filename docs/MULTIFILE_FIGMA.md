# Edit beberapa file Figma

Jalankan build FigtoBlox terbaru di masing-masing file yang ingin diedit. Tidak perlu menutup panel file lain. Plugin mendaftarkan sessionId dan documentKey; bila Figma tidak memberikan file key, plugin menyimpan UUID dokumen lokal di pluginData root. Nama file hanya alias ketika unik. Membuka ulang plugin mengganti sessionId.

1. Panggil `figtoblox_list_documents`.
2. Pilih fileName yang benar, lalu bawa **documentKey + sessionId** hasil listing ke inspect, preview, execute, capture, motion atau send.
3. Gunakan `figtoblox_execute_batch` untuk maksimal delapan operasi pada dokumen berbeda. Tiap operasi berisi documentKey, sessionId dan code Plugin API. Gabungkan langkah berurutan pada file yang sama dalam satu code.
4. Periksa hasil per dokumen. Batch tidak atomik: satu berhasil dan satu gagal berarti hanya file gagal yang perlu diperiksa sebelum retry. Timeout dapat terjadi setelah eksekusi mulai; inspect ID yang disentuh terlebih dahulu.

Bridge memakai antrean terpisah per sesi, dispatch sekali, hasil hanya dari sesi yang dituju, penolakan dokumen sibuk, expiry request dan TTL presence 120 detik. Sesi lama bisa terlihat sebentar setelah reload; pilih sesi terbaru yang merespons. Alias/nama ganda tanpa sessionId ditolak. Core exporter juga memeriksa identitas dokumen/sesi sebelum menjalankan request.

HTTP legacy untuk plugin lama tetap hanya satu panel dan tidak menerima broadcast request milik sesi baru. Mulai sesi MCP baru agar dua tool tambahan muncul (total 12). Main-sandbox tick membantu polling ketika timer iframe desktop berada di background. Tidak ada API untuk membuka file yang tidak diberikan/terhubung; buka file dan jalankan exporter di Figma dahulu.

## Bukti 18 Oktober 2026

SDK stdio benar-benar mengedit fixture terisolasi `FigtoBlox_Multifile_Test` secara bersamaan di **Learn Roblox To Figma** (`15:4`) dan **Learn UI Last Roblox** (`1:1186`). Readback tiap file menemukan satu fixture dengan marker documentKey masing-masing dan revision 2. File pertama berwarna biru, kedua cokelat. Request awal pada file kedua ditolak busy saat ada operasi lain; setelah operasi itu selesai, percobaan berikutnya berhasil tanpa menggandakan fixture. Bukti lokal: ignored `bridge-local/data/multifile-evidence.json`.

Tes HTTP otomatis mencakup dua file, salah sesi membalas, dispatch sekali, dokumen sibuk, nama ganda, partial batch failure dan balasan kedaluwarsa. `npm --prefix mcp-server test`: 25 tes lulus termasuk seluruh suite lain. Belum ada klaim edit atomik, sinkronisasi konflik antar-user atau merge properti manual.

Perubahan identity dari name fallback lama ke UUID baru bisa menghasilkan import Studio terpisah untuk fixture lama. Fixture primitive pada tes diarsipkan dengan Enabled=false, dan adapter demo dipindahkan ke import canonical yang baru. Reimport berikutnya menggunakan canonical documentKey yang sama; jangan mengganti identitas untuk memperbarui desain yang sama.
