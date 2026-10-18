# Figma Desktop Bridge (Local MCP Integration)

Modul ini mengintegrasikan **Figma Desktop Bridge** ke dalam repository **FigtoBlox**. Dengan adanya modul ini, repository FigtoBlox menjadi satu-satunya sumber lengkap untuk dua kebutuhan integrasi Figma & Roblox Studio:

1. **Figma Desktop Bridge (`figma-desktop-bridge/`):**
   - Berfungsi sebagai jembatan AI (via MCP / WebSocket lokal pada port `9223`–`9232`).
   - Memungkinkan AI (Codex, Antigravity, Claude, Cursor) membaca kanvas Figma, menginspeksi layer, mengedit teks/warna/Auto Layout, dan mengambil screenshot langsung tanpa menggerakkan mouse.
2. **FigtoBlox Bridge (`figma-plugin/` + `bridge-local/` + `studio-plugin/`):**
   - Berfungsi sebagai exporter langsung dari Figma ke Roblox Studio via HTTP REST (`http://localhost:8790`).
   - Mengonversi layer Figma menjadi `ScreenGui`, `Frame`, `TextLabel`, `ImageLabel`, `UIStroke`, `UICorner`, dan `UIGradient` asli Roblox, serta meng-upload asset gambar ke Roblox Open Cloud.

---

## 📁 Struktur Direktori

```
figma-desktop-bridge/
├── plugin/
│   ├── manifest.json      # Manifest plugin Figma Desktop Bridge
│   ├── code.js            # Engine plugin Figma (komunikasi WebSocket lokal)
│   ├── ui.html            # UI modal plugin Figma (status Connected, green dot)
│   └── .version           # Versi build
├── mcp-server/
│   ├── package.json       # Dependencies MCP (@modelcontextprotocol/sdk, figma-console-mcp)
│   └── bridge-session.mjs # Runner bridge session untuk interaksi MCP via CLI/stdio
└── README.md              # Dokumentasi ini
```

---

## 🚀 Cara Setup di Figma Desktop

1. Buka aplikasi **Figma Desktop**.
2. Masuk ke menu: **Plugins → Development → Import plugin from manifest...**.
3. Pilih file: `figma-desktop-bridge/plugin/manifest.json`.
4. Jalankan plugin: **Plugins → Development → Figma Desktop Bridge**.
5. Biarkan panel plugin tetap terbuka (akan muncul status `Connected — AI can work...` dengan lampu hijau).

---

## 🤖 Konfigurasi MCP Client (Codex / Antigravity / Claude / Cursor)

### Untuk Claude Desktop (`claude_desktop_config.json`) / Antigravity:
```json
{
  "mcpServers": {
    "figma-console": {
      "command": "node",
      "args": [
        "E:\\SkillAgentShakthi\\Figma\\figma-desktop-bridge\\mcp-server\\node_modules\\figma-console-mcp\\dist\\local.js"
      ]
    }
  }
}
```

### Untuk Codex (`config.toml`):
```toml
[mcp_servers.figma-console]
command = 'node'
args = ['E:\SkillAgentShakthi\Figma\figma-desktop-bridge\mcp-server\node_modules\figma-console-mcp\dist\local.js']
```

---

## ⚡ Perbedaan Peran Kedua Plugin

| Fitur | Figma Desktop Bridge | FigtoBlox Exporter |
| :--- | :--- | :--- |
| **Lokasi Plugin** | `figma-desktop-bridge/plugin/manifest.json` | `figma-plugin/manifest.json` |
| **Tujuan Utama** | AI Canvas Manipulation (baca & edit Figma) | Figma → Roblox Studio Conversion |
| **Protokol** | Local WebSocket (`9223`–`9232`) + MCP stdio | Local HTTP API (`8790`) + Studio Plugin |
| **Target Output** | Figma Node Layers, Auto Layout, Style | Roblox GuiObjects & Luau Code |
