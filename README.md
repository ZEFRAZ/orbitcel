# ORBITCEL — 360° Cel Character Workbench

Workbench animasi karakter bergaya **2D cel-shaded** berbasis **Three.js** dengan rotasi **360° penuh**, kontrol **pose kustom + keyframe timeline**, **ekspresi 2D dinamis**, serta **pipeline ekspor untuk compositing dunia 3D & referensi AI**.

## Menjalankan Proyek

```bash
npm install
npm run dev
```

Buka `http://localhost:5173` di browser.

## Fitur Utama

- **True 2D Hand-Drawn Rig di atas Three.js**:
  - **Three.js** menggerakkan kerangka tulang 3D (*3D skeletal hierarchy*), kamera orbit **360° + elevasi (`-25°` s/d `+45°`)**, kompas lantai 3D, proyeksi **Ortho 2D / Persp 2.5D**, dan *depth-sorting* otomatis antar bagian tubuh & prop.
  - **Visual 100% Ilustrasi 2D *Hand-Inked***: kurva Bezier, *flat cel fill*, kilau baja 2D, lipatan mantel 2D, serta *angle-morphing* kontinu ala Live2D dari `Depan 0° → 3/4 → Samping 90° → Belakang 180° → 360°`.
  - Irama animasi **12 FPS (2D On-Twos)**, **24 FPS (Anime)**, dan **60 FPS**.
- **Kostum & Perlengkapan Modular**:
  - 5 palet finishing baja (`Baja Klasik`, `Baja Gelap`, `Baja Gading`, `Perunggu Kuno`, `Vanguard Merah`) + kustom warna rambut, kulit, mantel, dan aksen.
  - Toggle modular: `Helm Visor` (buka/tutup), `Bulu Helm`, `Pelat Bahu`, `Mantel` dengan fisika kain 3-segmen, `Sabuk & Kantong`, `Pedang Bersarung`, `Pelindung Siku/Lutut`, 3 gaya rambut, dan **Mode Manekin Tanpa Kostum**.
  - 7 prop interaktif (`Pedang`, `Tongkat Latihan`, `Peti Kayu`, `Botol Ramuan`, `Smartphone`, `Buku & Pena`, `Laptop & Meja`).
- **Gerakan, Pose Sendiri & Timeline Keyframe**:
  - 12 preset gerakan prosedural + crossfade halus (`Diam`, `Jalan`, `Lari`, `Lompat Gembira`, `Melambai`, `Pegang Botol`, `Bawa Peti Dua Tangan`, `Telepon`, `Mengetik`, `Menulis`, `Pose Tongkat Latihan`, `Tebas Pedang`).
  - Editor sendi penuh (**Additive** di atas animasi atau **Pose Manual Penuh**), 8 preset pose cepat, tombol Simetri, dan **Timeline Keyframe Kustom** (Smooth / Linear / Stepped).
- **Wajah & Ekspresi 2D Dinamis**:
  - 8 preset ekspresi + kontrol modular bentuk mata, alis, mulut, arah lirikan mata, rona pipi, **Auto-Blink**, dan **Auto Lip-Sync**.
- **Ekspor 3D Compositing & AI**:
  - Render Pass: `Cel 2D`, `Flat Albedo`, `Lineart` (mendukung alpha transparan khusus garis tinta), `Manekin`, dan `Depth Map`.
  - Ekspor **PNG Transparan** (`512/1024/2048px`), **Turnaround Sheet 4/8 Sudut**, **Sprite Sheet PNG + JSON Manifest**, **Video WebM** (Loop Animasi / Putar 360°), serta **Simpan/Muat Preset JSON**.

## Pintasan Keyboard

- `Space`: Putar / Jeda animasi
- `Arrow Left` / `Arrow Right`: Mundur / Maju 1 frame
- `Double-Click` panggung: Reset elevasi & zoom kamera
