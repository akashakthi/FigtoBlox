# Figma Desktop Bridge MCP — panduan manusia dan AI

Panduan ini mendokumentasikan koneksi lokal yang dipakai untuk mengedit Turtle Race Design langsung lewat Figma Plugin API. AI bisa membuat/mengubah frame, Auto Layout, komponen, variables, teks, gambar dan interaksi prototype tanpa menggerakkan mouse.

Setup ini memakai **figma-console-mcp + Figma Desktop Bridge**. Ini bukan exporter Figma → Roblox. Rencana exporter terpisah ada di `FIGMA_ROBLOX_PRIVATE_PLUGIN_PLAN.md`; jangan menganggap exporter tersebut sudah dibuat atau dijalankan.

## Mulai cepat

Bagian manusia:

1. Buka file tujuan di Figma Desktop dengan akun yang punya akses edit.
2. Jalankan **Plugins → Development → Figma Desktop Bridge**.
3. Biarkan panel plugin terbuka selama AI bekerja. Status Connected berarti ada koneksi; AI tetap perlu melakukan probe dari MCP client-nya sendiri.
4. Setelah desain selesai, gunakan **Present/▶** untuk mencoba scrolling dan interaksi prototype. Kanvas editor menampilkan viewport awal yang terpotong; scroll konten prototype berbeda dari pan/zoom kanvas.

Prompt untuk Codex yang sudah memiliki skill lokal:

```text
Pakai $figma-desktop-bridge untuk lanjut mengedit TurtleRace di Figma.
Baca docs/design-system/FIGMA-MCP-GUIDE.md dan handoff terbaru.
Probe bridge, verifikasi file tujuan, inspect frame sebelum mengedit,
gunakan layer native editable, lalu screenshot dan laporkan hasilnya.
Kerjakan hanya perubahan yang saya minta.
```

Prompt untuk AI lain yang tidak mendukung skill Codex:

```text
Baca D:/Axentive/Tools/TurtleRace/docs/design-system/FIGMA-MCP-GUIDE.md.
Gunakan tool dari server figma-console MCP yang terhubung ke Figma Desktop Bridge.
Verifikasi koneksi serta file sebelum menulis. Lanjutkan perubahan desain yang saya minta
sebagai frame, teks dan komponen native editable; validasi dengan screenshot.
```

Skill terpasang pada komputer ini:

`C:/Users/Administrator/.codex/skills/figma-desktop-bridge/SKILL.md`

Skill otomatis bisa dipilih bila relevan, atau dipanggil eksplisit sebagai `$figma-desktop-bridge`. Sesi baru dapat memuatnya lewat katalog skill; sesi yang belum menyegarkan katalog tetap bisa membaca file SKILL.md langsung. Untuk memindahkan ke instalasi Codex lain, salin seluruh folder `figma-desktop-bridge` ke direktori skills milik instalasi tersebut. Untuk AI non-Codex, gunakan panduan Markdown ini dan konfigurasi MCP milik client-nya.

## Instalasi yang sudah ada di komputer ini

| Bagian | Lokasi / hasil inspeksi |
|---|---|
| MCP server | `figma-console-mcp` package 1.40.9 |
| Node | `C:/Program Files/nodejs/node.exe` |
| Entrypoint | `C:/Users/Administrator/.codex/tools/figma-console-mcp/node_modules/figma-console-mcp/dist/local.js` |
| Manifest plugin | `C:/Users/Administrator/.figma-console-mcp/plugin/manifest.json` |
| Konfigurasi Codex | `C:/Users/Administrator/.codex/config.toml`, bagian `mcp_servers.figma-console` |
| Transport | Local WebSocket, port tersedia 9223–9232; jangan mengunci asumsi ke satu port |

Pada pemeriksaan 17 Oktober 2026, probe sukses dan koneksi aktif memakai port 9226. Status melaporkan bridge/bundled plugin 1.39.0. Ini snapshot diagnostik, bukan kewajiban versi universal: periksa ulang saat troubleshooting dan jangan melakukan upgrade hanya karena nomor plugin berbeda dari package.

Konfigurasi Codex yang sudah diverifikasi ada:

```toml
[mcp_servers.figma-console]
command = 'C:\Program Files\nodejs\node.exe'
args = ['C:\Users\Administrator\.codex\tools\figma-console-mcp\node_modules\figma-console-mcp\dist\local.js']
```

Client lain yang memakai format MCP JSON dapat mendaftarkan proses stdio yang sama, dengan path sesuai komputer tujuan:

```json
{
  "mcpServers": {
    "figma-console": {
      "command": "C:\\Program Files\\nodejs\\node.exe",
      "args": ["C:\\Users\\Administrator\\.codex\\tools\\figma-console-mcp\\node_modules\\figma-console-mcp\\dist\\local.js"]
    }
  }
}
```

Contoh JSON tersebut adalah pemetaan command/args; cara memuat konfigurasinya mengikuti client masing-masing. Di komputer ini server sudah terdaftar: gunakan tool yang tersedia terlebih dahulu. Jangan menjalankan salinan server tambahan hanya untuk mengetes koneksi.

Jika plugin belum ada di daftar Development, pilih **Import plugin from manifest**, buka manifest di atas, lalu jalankan Figma Desktop Bridge. Jika pindah komputer, install package/bridge yang sesuai dan gunakan `pluginPath` dari `figma_get_status`, bukan path lama dari komputer ini. Koneksi lokal untuk Plugin API tidak memerlukan Figma access token. Operasi REST/library lintas file tertentu dapat memerlukan token; itu jalur berbeda.

## Tool yang digunakan

Nama tool lengkap bergantung pada client. Pada sesi Codex ini prefix-nya `mcp__figma_console__`; client lain bisa menampilkan nama pendeknya. Selalu baca schema tool yang tersedia.

| Tool | Kegunaan |
|---|---|
| `figma_get_status({probe:true})` | Probe roundtrip dan informasi transport/pluginPath |
| `figma_list_open_files({})` | Verifikasi file key, nama dan file aktif |
| `figma_navigate({url,lock:true})` | Pilih/pin file yang sudah connected; tidak membuka app atau menjalankan plugin |
| `figma_search_components({query,limit})` | Cari komponen lokal sebelum membuat yang baru |
| `figma_execute({fileKey,code,timeout})` | JavaScript di konteks Plugin API; timeout maksimum30000ms pada server yang diverifikasi |
| `figma_capture_screenshot({nodeId,scale:1})` | Screenshot live dari bridge, bukan snapshot REST/cloud |

Urutan awal: probe → list file → pilih/pin tujuan → inspect frame/komponen → edit → screenshot → perbaiki masalah yang terlihat → verifikasi. Berikan fileKey pada execute. Karena screenshot/search menargetkan file aktif, pin file jika ada lebih dari satu koneksi dan periksa lagi setelah reconnect.

## Contoh membaca file

Panggil `figma_execute` dengan fileKey tujuan dan JS berikut. Contoh ini read-only:

```javascript
await figma.loadAllPagesAsync();
return {
  fileName: figma.root.name,
  pages: figma.root.children.map(p => ({id: p.id, name: p.name}))
};
```

Inspect frame memakai nama/ID yang ditemukan hidup, bukan menebak ID dari chat lama:

```javascript
const page = figma.root.children.find(p => p.name === '02 Screens & Responsive QA');
if (!page) throw new Error('Page tujuan tidak ditemukan');
await figma.setCurrentPageAsync(page);
const frame = page.findOne(n => n.type === 'FRAME' && n.name === 'Store / Improved / 1380×640');
if (!frame) throw new Error('Frame tujuan tidak ditemukan');
return {
  id: frame.id,
  name: frame.name,
  width: frame.width,
  height: frame.height,
  children: frame.children.map(n => ({id: n.id, name: n.name, type: n.type}))
};
```

Set page secara async pada setiap script yang membutuhkan konteks page. Tool bisa mereset currentPage di antara panggilan. Batasi output pada bagian yang relevan agar hasilnya tidak terpotong.

## Mengubah layer, teks dan komponen

Tuliskan JavaScript langsung dengan top-level `await` dan `return`. Jangan bungkus async IIFE, menjalankan `figma.closePlugin`, atau memakai `figma.notify`. Mutasi dilakukan berurutan agar dua script tidak saling menimpa state.

Load font sebelum mengubah teks, ukuran, style atau binding teks:

```javascript
// textNode berasal dari pencarian node yang sudah diverifikasi.
for (const part of textNode.getStyledTextSegments(['fontName'])) {
  await figma.loadFontAsync(part.fontName);
}
textNode.characters = 'Judul baru';
return {mutatedNodeIds: [textNode.id]};
```

Contoh ini untuk node teks yang dapat diedit langsung. Untuk teks di component instance, gunakan property yang diekspos oleh komponen:

```javascript
const key = Object.keys(instance.componentProperties)
  .find(k => k.split('#')[0] === 'Label');
if (!key) throw new Error('Komponen belum mengekspos property Label');
instance.setProperties({[key]: 'VIEW ALL ODDS'});
return {mutatedNodeIds: [instance.id], properties: instance.componentProperties};
```

Jangan mengandalkan edit `characters` pada child instance karena bisa gagal diam-diam. Setelah clone komponen, periksa definisi property: pada bridge ini clone tidak menyalin binding TEXT/INSTANCE_SWAP secara otomatis. Buat property pada standalone component atau component set baru, lalu pasangkan `componentPropertyReferences.characters` / `mainComponent` ke key baru. Inspect `componentPropertyDefinitions` pada owner tersebut, bukan variant child.

`resize` mengubah kotak, sedangkan `rescale` ikut mengubah skala konten. Child dengan constraints MIN dapat tetap kecil saat parent instance diperlebar. Font pada nested badge yang sudah di-rescale juga bisa tetap efektif di bawah12 meskipun setter fontSize dipanggil; baca nilai efektif dan koreksi skala instance sebelum resize kotaknya. Validasi hasil, jangan hanya mengandalkan tidak adanya exception.

Untuk kerja visual, muat skill Figma resmi yang relevan bila tersedia: figma-use untuk Plugin API, figma-generate-design untuk screen, figma-generate-library untuk komponen/tokens. Gunakan typings yang disertakan untuk property baru. Render UI sebagai layer native; screenshot hanya referensi/QA, bukan fill satu layar penuh sebagai hasil akhir.

## Responsive dan scroll seperti game

Contoh konsep scroll native; node `viewport` dan `feed` harus merupakan frame yang sudah dibuat dalam scope tugas:

```javascript
viewport.clipsContent = true;
viewport.overflowDirection = 'VERTICAL';
// Tinggi viewport tetap. Feed di dalamnya harus lebih tinggi dan tersusun Auto Layout.
await tab.setReactionsAsync([{
  trigger: {type: 'ON_CLICK'},
  actions: [{
    type: 'NODE', destinationId: sectionBanner.id, navigation: 'SCROLL_TO',
    transition: {type: 'SCROLL_ANIMATE', easing: {type: 'EASE_OUT'}, duration: 0.32}
  }]
}]);
return {mutatedNodeIds: [viewport.id, tab.id],
  viewportHeight: viewport.height, contentHeight: feed.height};
```

Letakkan header, tabs dan footer tetap di luar scroll body. Untuk Store, action pembelian berada di masing-masing egg card dan ikut feed sesuai kode. Overflow horizontal hanya untuk PossibleHatches bila empat preview tidak muat. Tab harus menunjuk ke banner dalam scroller yang benar.

Di TurtleRace, pakai breakpoint container dari source: egg side-by-side mulai 760px, action stacked di bawah 650px, tiny info di bawah 420px. Minimum target utama 44px dan label esensial 12px. Reflow/scroll konten, bukan mengecilkan seluruh screen. Portrait adalah robustness design; game saat ini landscape.

Native overflow/reaction dapat diverifikasi lewat API; perilaku interaktif harus dicoba di Present jika aksesnya tersedia. Figma tidak otomatis meniru active-tab tracking berbasis CanvasPosition Roblox; laporkan batas simulasi itu. Resize Figma tidak membuktikan perilaku runtime Roblox, touch/gamepad, safe inset atau pembelian.

## Gambar dan art

Cari imageHash/komponen yang sudah diimpor serta aset lokal terlebih dahulu. TurtleRace memiliki TurboIcons, TurboArt, empat egg PNG dan turtle model renders. Gunakan gambar sebagai asset terpisah di dalam UI editable. Buat close/check/plus dan geometry sederhana sebagai vector native.

Arahan visual pengguna: warna toony pekat dan cerah dengan kontras terang–gelap, jarak rapi, tanpa garis dekoratif yang tidak perlu. Jangan mengganti ilustrasi dengan kumpulan garis. Jika art memang belum ada, gunakan skill/tool image generation untuk asset raster yang diperlukan, import hasilnya, dan catat provenance. Tidak perlu generate ulang aset yang sudah cocok. Jangan mengarang species, ID asset, harga Robux, diskon atau data peluang.

Jalur import yang berhasil pada bridge ini:

```javascript
// base64Data diteruskan oleh host orchestration; jangan dicetak ke chat.
const image = figma.createImage(figma.base64Decode(base64Data));
target.fills = [{type: 'IMAGE', imageHash: image.hash, scaleMode: 'FIT'}];
return {mutatedNodeIds: [target.id], imageHash: image.hash};
```

Gunakan `figma_set_image_fill` bila tool tersebut bekerja pada versi bridge yang aktif; panggilan tersebut pernah timeout di setup ini, sehingga Plugin API di atas dipakai sebagai fallback. Tool output shell dapat memotong base64 besar walaupun ujung output masih terlihat lengkap. Jangan meneruskan string terpotong.

Jika host perlu memindahkan byte lewat output shell yang dibatasi, baca beberapa chunk terpisah; contoh chunk300000 byte (habis dibagi3), encode masing-masing, gabungkan berurutan, lalu validasi total panjang base64 = `4 * ceil(fileByteLength / 3)`. Chunk terakhir boleh memiliki padding. Baca chunk dalam panggilan terpisah di host; jangan menggabungkan semua output besar lalu terkena batas yang sama. Transfer ini mengubah transport, bukan mengedit artwork.

## Error dan lanjut kerja

| Gejala | Tindakan |
|---|---|
| Tidak ada tool figma-console | Periksa registrasi MCP client dan muat/restart sesi sesuai client; skill tidak memasang server otomatis |
| Connected di plugin tetapi probe gagal | Pastikan client yang dipakai melihat koneksi pada get_status/list_open_files; beberapa app dapat memiliki server/port berbeda |
| File tujuan tidak ada di list | Buka file yang benar dan jalankan bridge pada file itu; figma_navigate tidak bisa meluncurkan plugin |
| Timeout setelah write | Inspect canvas hidup dan ID hasil sebelum retry; script mungkin sudah selesai |
| Label/preview tetap default | Periksa property definitions dan binding clone, lalu setProperties; screenshot untuk memastikan isi berubah |
| Node hilang setelah reconnect | Re-probe dan inspect live canvas; jangan menganggap ledger sebagai kondisi terbaru |
| Screenshot child kosong/terpotong | Ancestor mungkin clip. Clone sementara ke QA container tanpa clipping, screenshot, lalu hapus container persis itu |
| Font unloaded | Load font aktual sebelum mutasi; gunakan nama style yang tersedia |
| Invalid base64 | Periksa byte length, truncation dan urutan chunk; jangan retry payload yang sama tanpa pemeriksaan |

Simpan `createdNodeIds`, `mutatedNodeIds`, removed root IDs dan frame links pada ledger lokal. Periksa `success/error/resultAnalysis` di JSON tool, bukan hanya keberhasilan transport MCP. Bersihkan hanya partial/QA nodes yang kepemilikannya dan ID-nya terverifikasi. Jangan menghapus komponen/halaman lama berdasarkan tebakan.

## Melanjutkan TurtleRace

Tujuan yang sekarang didokumentasikan: [Turtle Race Design](https://www.figma.com/design/gkT5hX8kXC0C0XgQ3p0x5G/Turtle-Race-Design), fileKey `gkT5hX8kXC0C0XgQ3p0x5G`. Tetap verifikasi file hidup sebelum write.

Baca sesuai scope:

- `AGENTS.md`, `design system.md`: aturan project dan anatomy/source mapping.
- `artifacts/figma-handoff/STATUS.md`: status keseluruhan terbaru; pekerjaan screen-system besar masih sebagian.
- `artifacts/figma-handoff/TOONY-HUD.md`: hasil HUD toony yang sudah direvisi vivid.
- `artifacts/figma-handoff/STORE-POLISH.md`: sembilan Store responsive, links dan batas verifikasi.
- `artifacts/figma-handoff/store-polish-final-audit.json`: hasil final Store; jangan mengambil kondisi awal dari generator lama.

Halaman utama yang pernah dipakai: References/Assets, 01 Foundations & Components, 02 Screens & Responsive QA. Temukan lagi nama/ID aktual; nama bukan jaminan ID permanen. Jangan menjalankan generator lama hanya karena script-nya tersimpan.

Ini panduan operasional, bukan izin mengubah semua screen atau gameplay. Pertahankan scope instruksi terbaru pengguna. Kode Roblox berada di `src/client/Experience`; perubahan Figma tidak otomatis diterapkan ke sana.
