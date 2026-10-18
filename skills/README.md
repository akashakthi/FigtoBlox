# Skills FigtoBlox untuk Codex dan Hermes

| Skill | Dipakai untuk |
|---|---|
| [game-ui-ux](game-ui-ux/SKILL.md) | UI game dari nol atau referensi: art direction, tokens, state, input, Figma dan prototype, lalu review hasil Roblox. |
| [juice-animation](juice-animation/SKILL.md) | Memilih timing dan intensitas feedback, interruption, reduced motion; adaptasi Juice Rulebook pengguna. |
| [figtoblox](figtoblox/SKILL.md) | Inspect/edit Figma, konfigurasi layout/motion, preview blueprint, kirim ke receiver Studio dan cek receipt. |

Installer `scripts/install_mcp.py` menyalin ketiganya ke Codex dan Hermes sambil mempertahankan konfigurasi MCP lain. Skill tersedia pada giliran/percakapan baru setelah instalasi.

## Contoh permintaan

> Pakai game-ui-ux dan juice-animation. Buat inventory RPG fantasy dari nol di Figma, artboard 1920×1080, 24 slot, detail item dan Equip/Close. Buat state selected/pressed/disabled serta prototype scroll. Pakai Design 1:1 shrink-only; preview dulu, lalu export ke place uji Roblox dan cek Play. Equip masih demo lokal, jangan ubah inventory server.

> Pakai game-ui-ux untuk meniru screenshot achievement ini. Ukur layoutnya, pisahkan artwork dari kontrol, buat prototype di Figma, lalu export lewat figtoblox. Jelaskan bagian raster/native dan selisih yang masih terlihat.

Untuk portrait atau gamepad, sebutkan target perangkat agar variant dan navigasinya dirancang, bukan sekadar mengecilkan artboard desktop. Bila Figma meminta login atau panel exporter belum aktif, login/jalankan panel di aplikasi sendiri; credential tidak disimpan dalam skill.

## Sumber yang dipilih

`game-ui-ux` mengambil bagian yang relevan dari [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) dan [taste-skill](https://github.com/Leonxlnx/taste-skill). Snapshot versi dan lisensi MIT disimpan di `third_party/design-skills/`; lisensi juga ikut installed skill. [Keputusan adaptasi](game-ui-ux/references/sources.md) mencatat apa yang dipakai, diubah dan tidak disertakan. Dataset/search engine/CLI upstream bukan bagian dari instalasi ini.
