# Kalkulator Saintifik Colourful

Kalkulator saintifik untuk pelajar sekolah menengah, dengan 10 tema warna. Boleh dipasang pada skrin utama telefon dan berfungsi tanpa internet.

Buka: https://lubokmaju.github.io/KALKULATOR-Saintifik/

## Pasang di Android

Buka link di Chrome, tekan **Pasang** (atau menu ⋮ → **Tambah pada skrin utama**).

## Untuk pembangun

Tiada langkah binaan. GitHub Pages menyiarkan fail di akar repo ini terus.

- `engine.js` enjin kiraan, `ui.js` paparan dan pad kekunci, `themes.js` tema, `sw.js` simpanan luar talian
- Ujian: `node test/engine.test.js` dan `node test/ui.js` (perlu Playwright)
- Selepas menukar fail aplikasi, naikkan nombor `CACHE` dalam `sw.js`

Fon Lexend: lihat `lexend-LICENSE.txt`.
