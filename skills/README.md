# FigtoBlox AI skills

Start with **[figtoblox-ui](figtoblox-ui/SKILL.md)**. It combines the design workflow, Figma guidance and [Roblox motion recipes](figtoblox-ui/references/roblox/motion.md). You can plan, explore styles and review a supplied screenshot offline. Live work needs the [separate connection setup](../docs/START_HERE.md).

## Install one portable skill

1. Copy the complete `skills/figtoblox-ui` directory into the skill directory supported by your client. Alternatively, run `python scripts/package_ui_skill.py` from the repository root and extract `output/figtoblox-ui.zip` there. Keep one copy. The entry point should be `figtoblox-ui/SKILL.md` with its sibling folders intact.
2. Use a client that can read a Markdown entry point with YAML `name` and `description`, follow relative links and read bundled text and JSON. In a chat without local file access, provide the entry point and relevant references manually. The Python routing helper is optional. Building the ZIP requires Python 3.11+ and the standard library.
3. Reload skills or start a fresh conversation. Try the prompt below. The first response should ask about the intended look or offer choices if you are unsure.

> Use figtoblox-ui for an equipment screen. I have no style reference. Show me three directions and wait for my choice. After I approve a layout, include hover, controller focus, touch press and an opening and closing inventory panel. Preview before sending anything.

For existing interactive UI, try this narrower prompt.

> Use figtoblox-ui to add feedback to Equip and Close and a transition to the inventory panel in my selected Figma frame. Preserve other effects. Preview the blueprint and show which controls have motion. Stop before Studio delivery.

## Compatibility skills

The following folders remain available for earlier workflows. The portable skill can run on its own.

| Skill | Dipakai untuk |
|---|---|
| [game-ui-ux](game-ui-ux/SKILL.md) | UI game dari nol atau referensi: art direction, tokens, state, input, Figma dan prototype, lalu review hasil Roblox. |
| [juice-animation](juice-animation/SKILL.md) | Memilih timing dan intensitas feedback, interruption, reduced motion; adaptasi Juice Rulebook pengguna. |
| [figtoblox](figtoblox/SKILL.md) | Inspect/edit Figma, konfigurasi layout/motion, preview blueprint, kirim ke receiver Studio dan cek receipt. |
| [figtoblox-design-system](figtoblox-design-system/SKILL.md) | Palette, typography, variables/styles dan komponen/variants sebelum screen; adaptasi figma-generate-library untuk Roblox. |
| [figtoblox-figma-authoring](figtoblox-figma-authoring/SKILL.md) | Naming/tag layer, native button/frame, Auto Layout, Hug/Fill, scroll/grid dan pemeriksaan blueprint; adaptasi figma-use untuk MCP FigtoBlox. |

The existing `scripts/install_mcp.py` installer updates **both** Codex and Hermes. It requires both existing configurations and copies the portable skill plus the five compatibility skills. For one client use the manual steps above.

Untuk fondasi UI, mulai dengan `figtoblox-design-system`; saat membuat node, pakai `figtoblox-figma-authoring` dan transport `figtoblox`. Keduanya memakai Plugin API lewat exporter existing, tanpa computer use. Contoh: “Buat palette dan perbandingan font dari referensi ini dulu; lanjut komponen setelah arah visual dipilih. Siapkan naming, Auto Layout dan specimen scroll yang bisa diperiksa di blueprint Roblox.”

## Contoh permintaan

> Pakai game-ui-ux dan juice-animation. Buat inventory RPG fantasy dari nol di Figma, artboard 1920×1080, 24 slot, detail item dan Equip/Close. Buat state selected/pressed/disabled serta prototype scroll. Pakai Design 1:1 shrink-only; preview dulu, lalu export ke place uji Roblox dan cek Play. Equip masih demo lokal, jangan ubah inventory server.

> Pakai game-ui-ux untuk meniru screenshot achievement ini. Ukur layoutnya, pisahkan artwork dari kontrol, buat prototype di Figma, lalu export lewat figtoblox. Jelaskan bagian raster/native dan selisih yang masih terlihat.

Untuk portrait atau gamepad, sebutkan target perangkat agar variant dan navigasinya dirancang, bukan sekadar mengecilkan artboard desktop. Bila Figma meminta login atau panel exporter belum aktif, login/jalankan panel di aplikasi sendiri; credential tidak disimpan dalam skill.

## Sumber yang dipilih

`game-ui-ux` mengambil bagian yang relevan dari [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) dan [taste-skill](https://github.com/Leonxlnx/taste-skill). Snapshot versi dan lisensi MIT disimpan di `third_party/design-skills/`; lisensi juga ikut installed skill. [Keputusan adaptasi](game-ui-ux/references/sources.md) mencatat apa yang dipakai, diubah dan tidak disertakan. Dataset/search engine/CLI upstream bukan bagian dari instalasi ini.
