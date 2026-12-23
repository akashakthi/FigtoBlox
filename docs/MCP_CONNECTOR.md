# FigtoBlox Bridge — local MCP for Codex and Hermes

Konektor ini memakai pipeline yang sudah ada:

```text
Codex / Hermes
  → mcp-server/server.mjs (MCP stdio)
  → bridge-local/server.mjs (127.0.0.1:8790)
  → Figma plugin FigtoBlox (Plugin API / exporter)
  → blueprint + PNG → bridge-local
  → Studio importer FigtoBlox → receipt apply
```

## Bridge startup and recovery

On the default local connection, starting the MCP server checks the service identity on `127.0.0.1:8790`. It reuses a healthy bridge and launches a background bridge on connection refusal. A bridge-dependent tool call repeats this check. An unrelated or unresponsive listener is left alone. The bridge can stay running when the client exits. Set `FIGTOBLOX_AUTOSTART=0` in the MCP process environment and restart the client to manage the service yourself. An explicit `FIGTOBLOX_BRIDGE_URL` also uses manual startup. The diagnostic probe never starts a bridge. A session may remain listed for up to 120 seconds after polling stops. For a live check use the exact document and session with `probeFigma: true`. The connector allows 15 seconds for the reply. If it expires, bring that file and the exporter to the foreground and repeat the read-only check.

After an update, restart the MCP integration and reopen the development plugin in the intended file. ON retries failed registration automatically when the service becomes available. OFF stops polling for that panel and retries an unconfirmed disconnect twice. It leaves other files and the bridge running. Figma alone cannot launch Node. Without a local MCP client, check port 8790 first. If unused, run `node bridge-local/server.mjs` or open `start-bridge.bat` on Windows.

Plugin **Figma Desktop Bridge** di `figma-desktop-bridge/` tetap merupakan jalur WebSocket terpisah. Untuk MCP ini, jalankan **FigtoBlox — Roblox UI Bridge** dari `figma-plugin/manifest.json`. Konektor tidak memerlukan server `figma-console` tambahan.

## Instalasi

Node 20+ diperlukan. Script installer memakai Python 3.11+ dan PyYAML; Python dari instalasi Hermes pada PC ini sudah menyediakan keduanya.

```powershell
npm --prefix mcp-server install --ignore-scripts
node figma-plugin/build.mjs
# Jalankan dengan Python 3.11+ yang memiliki PyYAML:
python scripts/install_mcp.py --node "C:/Program Files/nodejs/node.exe"
```

Installer menemukan Codex dari `CODEX_HOME` atau `~/.codex`, serta Hermes dari `HERMES_HOME`, `~/.hermes`, atau `%LOCALAPPDATA%/hermes`. Override tersedia lewat `--codex-home` dan `--hermes-home`. Installer memerlukan config client yang sudah ada, memverifikasi konfigurasi lain tetap sama secara semantik, membuat backup saat berubah, dan memasang skill `figtoblox-ui`, `figtoblox`, `juice-animation`, `game-ui-ux`, `figtoblox-design-system` dan `figtoblox-figma-authoring` pada kedua client. Dua skill terakhir mengadaptasi fondasi/komponen serta Plugin API untuk naming, Auto Layout, sizing, scroll dan font Roblox; tetap memakai MCP FigtoBlox existing. Lihat [katalog dan contoh penggunaan](../skills/README.md).

Entrypoint MCP adalah `mcp-server/server.mjs` dengan path absolut dan command Node absolut. Codex memakai `[mcp_servers.figtoblox]`; Hermes memakai `mcp_servers.figtoblox`. Timeout tool 240 detik mengakomodasi export/upload. [Dokumentasi MCP Codex](https://developers.openai.com/codex/mcp) menjelaskan registrasi stdio dan `config.toml`.

Untuk client yang sudah berjalan, reload integrasi MCP atau mulai sesi baru agar tool dan skill terdaftar. Perubahan config tidak menjamin daftar tool pada percakapan lama langsung diperbarui.

## Menjalankan dan menguji

1. Check the bridge as described above before starting another copy. Startup bridge tidak mengubah desain atau menjalankan restyle otomatis.
2. Login Figma Desktop sendiri bila diminta, import `figma-plugin/manifest.json`, jalankan exporter FigtoBlox di setiap file yang ingin diedit. Gunakan build baru untuk [routing multi-file](MULTIFILE_FIGMA.md); pilih documentKey/sessionId dari listing. Plugin lama hanya mendukung satu panel legacy.
3. Pasang importer via `install-studio-plugin.ps1`. Buka place uji di Studio Edit mode, buka panel FigtoBlox, izinkan HTTP plugin, aktifkan Live Sync + Auto-Sync.
4. Jalankan `node mcp-server/probe.mjs` untuk listing/status. Untuk roundtrip, tambah `--figma --document <documentKey> --session <sessionId>` bila beberapa panel aktif. HTTP online berbeda dari Figma connected; receiver kosong berarti Studio belum polling.
5. Gunakan `figtoblox_list_documents`, lalu `figtoblox_inspect_figma` dengan target documentKey/sessionId, dan catat nodeId. Ambil receiverId dari `figtoblox_status`; cocokkan Studio tujuan sebelum kirim.
6. `figtoblox_preview` terlebih dahulu, kemudian `figtoblox_send_to_roblox`. Upload gambar default mati; `uploadImages:true` memakai konfigurasi Open Cloud existing.
7. Periksa receipt menggunakan transferId dan seq dari respons. `pending` belum selesai. Hanya `applied` dari ACK Studio mengonfirmasi import; `failed` menyertakan error.

| Tool | Kegunaan |
|---|---|
| `figtoblox_list_documents` | Sesi Figma online beserta documentKey, sessionId dan fileName |
| `figtoblox_execute_batch` | Maksimal delapan edit dokumen independen; hasil per file, bukan transaksi atomik |
| `figtoblox_status` | Status bridge, receiver, opsi probe Figma |
| `figtoblox_inspect_figma` | Dokumen, halaman, selection dan child langsung |
| `figtoblox_preview` | Blueprint + diagnostics, tanpa upload/import |
| `figtoblox_send_to_roblox` | Export node tertentu dan kirim ke satu receiver |
| `figtoblox_send_blueprint` | Validasi schema dan kirim blueprint siap pakai |
| `figtoblox_transfer_status` | Receipt revisi tertentu |
| `figtoblox_execute_figma` | Script Plugin API dalam dokumen terverifikasi |
| `figtoblox_capture_figma` | PNG node untuk QA source |
| `figtoblox_motion_presets` | Current [motion presets](../shared/motion-presets.json), default parameters and limits |
| `figtoblox_set_motions` | Simpan/hapus metadata motion pada satu node Figma, tanpa mengirim ke Studio |

Preview/send menerima `sizingMode: "scale" | "offset"`. Panduan toggle, preview panel, artwork dan animated export: [RESPONSIVE_MOTION_GUIDE.md](RESPONSIVE_MOTION_GUIDE.md).

Timeout menghapus request yang belum diambil, sehingga request lama tidak berjalan saat plugin dibuka nanti. Jika script sudah mulai berjalan, hasilnya tetap mungkin berubah walau host timeout; inspect sebelum mengulang. Request bersamaan pada sesi yang sama ditolak dengan `figma_busy`; dokumen lain bisa tetap diproses.

## Verifikasi otomatis

```powershell
npm --prefix mcp-server test
```

Suite memakai port/data/cache sementara, mematikan kredensial upload, dan menguji SDK stdio, validasi schema, receiver routing, ACK, supersession, expiry, concurrency serta source exporter dengan Plugin API simulasi. Tidak mengubah kanvas Figma atau place Roblox yang hidup.

`scripts/test_install_mcp.py` menguji preservasi konfigurasi dan idempotensi installer dengan file sementara. Hasil tes otomatis dan live tercatat di [MCP_VERIFICATION.md](MCP_VERIFICATION.md).

Helper live eksplisit tersedia melalui `node mcp-server/live-test.mjs inspect`, lalu fase `prepare`, `preview`, `capture`, `send`, `receipt` dan `update`. `prepare` memerlukan documentKey yang sudah diverifikasi; `send` memerlukan receiverId yang cocok. Helper hanya membuat/mengubah frame berpenanda `FigtoBlox_MCP_Test` dan mencatat ledger di `bridge-local/data/`. Menjalankan tes otomatis tidak menjalankan helper live ini.

Untuk tes manual live, buat frame khusus `FigtoBlox_MCP_Test`: panel, teks, tombol dan satu gambar bila ingin menguji upload. Preview dan import; ubah teks, kirim ulang dengan identitas node yang sama, lalu verifikasi instance yang sama diperbarui dan custom LocalScript tetap ada. Cek screenshot, Undo dan tombol saat Play secara terpisah. Jangan menganggap test protokol atau receipt sebagai bukti visual/perilaku runtime.

Perbandingan arah gabungan: [FigBloxUI + Framewisp](FIGBLOX_FRAMEWISP_COMPARISON.md). Skill sumber: [skills/figtoblox/SKILL.md](../skills/figtoblox/SKILL.md).
