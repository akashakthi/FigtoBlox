# Referensi FigBloxUI untuk sizing FigtoBlox

Diperiksa 18 Oktober 2026 melalui [Supported Features](https://figbloxui.dev/supported-features/) dan [Getting Started](https://figbloxui.dev/getting-started/). Ini pembacaan dokumentasi resmi, bukan benchmark atau salinan source plugin.

Yang relevan: FigBloxUI mendokumentasikan konversi posisi piksel ke Scale, native Auto Layout/padding/gap, measured-position fallback untuk mixed absolute children, radius yang dinormalisasi, serta perbedaan perlakuan teks antara Offset dan Scaled. Fitur tersebut menjadi bahan audit denominator dan fallback FigtoBlox.

Penerapan project ini:

| Kebutuhan | Penerapan |
|---|---|
| Unit dapat dipilih | Scale/Offset pada exporter, blueprint, MCP dan importer |
| Proporsi desain mengikuti viewport | Fit proportional dengan referensi artboard/canvas sebenarnya |
| 1:1 tanpa membesar di monitor | Design/shrink-only: root UISizeConstraint maximum = canvas sumber, aspect fit pada viewport kecil |
| Fluid pin/stretch | Constraint MIN/MAX/CENTER/STRETCH/SCALE; teks/margin tetap piksel; mapping murni di shared/layout-core.cjs dan LayoutMath.luau |
| Auto Layout sederhana | Native UIListLayout, empat sisi UIPadding, gap memakai content-box denominator; measured fallback untuk wrap/space-between/mixed absolute pada subset ini |
| Scroll sizing | Engine probe membuktikan CanvasSize.Scale terhadap parent, child Scale terhadap canvas |
| Corner | Explicit Scale dinormalisasi; Offset/constraints tetap piksel; legacy fallback dipertahankan |
| QA | Source exporter simulation, actual browser panel, production function geometry in Studio, kemudian live import/Play |

Belum ada klaim setara seluruh fitur FigBloxUI: automatic Hug/Wrap lengkap, breakpoint/reflow mobile otomatis, seluruh masks/blends/multifill, RichText setiap run, PixFix dan native shadow parity tetap membutuhkan pekerjaan dan fixture tersendiri. Uniform fit 1:1 berarti geometri konsisten pada basis yang ditetapkan; font/rendering engine tidak dijanjikan identik setiap piksel.

Scope tambahan ini menyusul screenshot pengguna: source frame 640×360 terlihat sekitar dua kali lebih besar karena Fit mengisi viewport Studio. Itu berbeda dari salah denominator child. Design/shrink-only memberi ukuran maksimum 640×360, sambil mempertahankan kemampuan mengecil di viewport lebih kecil.
