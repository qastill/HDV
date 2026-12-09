# Pantau HDV Depo–Gardu

Dasbor pemantauan untuk pekerjaan survei truk berat (MDV/HDV) dan pemetaan depo–gardu induk. Tayang di https://hdvproject.vercel.app dan dikunci dengan kode akses.

## Isi situs

Disederhanakan agar fokus ke tujuan RFP: **mengumpulkan travel diary 500 truk, memetakan depo dan gardu induk terdekat (jarak dan kapasitas MVA), lalu menghitung pola operasi, waktu ngecas paling efektif, dan kebutuhan listrik bila 100% truk listrik.** Data cukup diketik di Isi Survei, atau rekap Excel lapangan diimpor dengan `tools/impor_rekap.py`; hasilnya langsung dihitung ulang. Data yang sudah masuk: rekap **Kalimantan Barat** (1 pool BBM di Pontianak, 52 truk tangki, 350 hari diary, 2.375 singgah).

| Menu | Isi |
|---|---|
| 📊 Hasil Survei (halaman pertama) | Langsung berupa dashboard analisa; selama belum ada diary, dashboard memakai contoh data berlabel jelas dan berganti otomatis ke data asli begitu diary pertama masuk.  Angka target RFP bisa diklik (👆 truk dan hari diary membuka Detail Truk; komoditas, operator besar, depo/pool, dan kualitas lembar membuka rincian singkat; dari rincian depo/pool, tombol *Lihat truk* membuka Detail Truk tersaring pool itu) (truk x/500, hari diary x/3.500, komoditas utama x/8, operator besar x/3, jumlah depo, lembar lengkap) dan 7 tab yang dihitung otomatis dari isian: ✅ Kesimpulan dan rekomendasi · 📑 **Analisa akhir** per pool (satu halaman berbahasa sehari-hari: *Bisakah truk di pool ini diganti truk listrik?* → jawaban singkat, saran, jarak, waktu ngecas, kebutuhan listrik, kesiapan jaringan, truk paling berat, dan yang belum diketahui; bisa dicetak/PDF) · 🚛 Pola operasi · 🔌 Waktu ngecas · ⚡ Kebutuhan listrik (bisa ubah asumsi) · 🏭 Depo vs gardu · 📈 Statistik deskriptif (mean, median, simpangan baku, min/maks, persentil) per kelas truk dan pola operasi |
| 🗺️ Depo & Gardu | Peta 114 depo, gardu induk, transmisi, dan gardu distribusi. Kartu depo menampilkan GI terdekat, jarak, kapasitas MVA, beban siang/malam, sisa kapasitas sampai 80%, dan kebutuhan 50 truk listrik. Tombol **⚡ Analisa grid (tambahan)** di atas peta membuka analisa jaringan: 🎯 Uji sambungan depo (kebutuhan 100% truk listrik dibanding sisa kapasitas GI, jalur sambungan TR/TM/TT, kartu pool tersurvei dengan saran sambungan dan jam ngecas, kondisi sistem listrik provinsi), ringkasan, beban siang vs malam, peta panas trafo, profil 15 menit, sebaran beban, dan statistik. Menu atas tetap lima. |
| ⬇️ Unduh | **📄 Laporan Akhir** (Word .docx dan versi cetak/PDF) yang dibuat dari data terbaru saat tombol ditekan; Excel (13 lembar: diary, perjalanan, truk, pool, statistik, depo, gardu induk, trafo GI, gardu distribusi, kamus data), Shapefile (.shp) dan GeoJSON peta depo–gardu, CSV, dan formulir cetak F1–F3. |

Menu atas hanya tiga: **Hasil Survei**, **Depo & Gardu**, **Unduh**.

- **Detail Truk** tidak lagi di menu atas; dibuka dengan mengeklik angka **🚛 truk disurvei** atau **hari diary** di Hasil Survei (ada tombol ← Kembali). Daftar semua truk hasil entri (cari kode/merek/bodi, saring pool, urutkan km/hari, parkir, diary, kode). Klik satu truk: judul merek · tahun · jenis · sumbu · bodi/kapasitas, 4 angka utama (km/hari, hari jalan, parkir di pool, kWh/hari) dengan tanda cocok truk listrik, profil F2 berikon (merek & tipe, tahun & umur, bodi, JBB, sumbu, BBM & konsumsi, komoditas, pola, rute utama, parkir malam, GPS, odometer, status), dan diary 7 hari sebagai garis waktu 24 jam; klik satu hari untuk tiap perjalanan (jam, asal → tujuan, km, kegiatan, muatan, lama singgah).
- **Isi Survei (formulir)** tidak lagi ditampilkan. Data survei masuk lewat unggah rekap Excel ke GitHub lalu `tools/impor_rekap.py` (lihat tabel alat di bawah). Formulir masih ada untuk keadaan darurat lewat tautan `…/pantau_hdv_depo_gardu.html#isi` (mode entri); di luar mode itu semua tombol isi survei disembunyikan. Formulir bergambar dan beranimasi, tiga langkah 🏭 data depo → 🚛 data truk → 📅 diary 7 hari, dengan batang kemajuan, ikon di tiap isian, dan kotak yang berubah hijau saat terisi. Hanya isian yang dipakai analisa RFP yang dipertahankan: lokasi depo, operasi dan armada, kelistrikan depo, persetujuan; kelas/jenis/bodi/tahun/BBM truk; perjalanan harian (jam, tempat, odometer, kegiatan, muatan, bongkar/antre, BBM). Saat diary diketik, kotak **Hasil hari ini** langsung menghitung jarak, perjalanan, jam kerja, kWh, **waktu ngecas di pool**, dan daya charger.

Menu lama (Grid, Rekomendasi, Tracker/Jadwal/Tugas/Lapor harian, Detail depo) sudah tidak ditampilkan. Isian formulir yang tidak dipakai analisa (narasumber/HP, data GPS/gate, tarif, genset, PLTS, pemilihan sampel, merek, sumbu, JBB, rute, sopir/sumber/catatan perjalanan, konfirmasi, foto odometer, insentif) sudah dibuang. Data penyulang, gardu distribusi per GI, rekaman meter 15 menit, dan beban harian GI dimuat lagi (`tools/pulihkan_grid.py`) sebagai **analisa tambahan** di Depo & Gardu, bukan menu utama.

**Satu aturan hitung di semua tab.** Listrik semalam = rata-rata jumlah kebutuhan semua truk per malam selama diary (1,2 kWh/km ÷ 0,9), disesuaikan ke jumlah armada pool. Daya = listrik semalam ÷ lama waktu ngecas di luar jam padat (22.00 sampai truk berangkat, dibatasi 4–10 jam) ÷ 0,95. Ukuran charger tiap truk (22/30/60/120/180 kW) dihitung dari hari terjauhnya. Sambungan PLN pool dianggap sudah dipakai kegiatan pool, jadi tidak dikurangkan dari kebutuhan. Truk yang memakai lebih dari 80% baterai pada hari terjauhnya ditandai 🟡 *baterai mepet*.

**Nama gardu induk seragam** di Jawa dan Kalimantan (`tools/seragam_gi.py`): tanpa awalan GI/GIS/GITET di data, GIS/GITET jadi akhiran, sistem Kalimantan Barat = Khatulistiwa, dan nama serta kapasitas GI di data depo selalu sama dengan peta. GI yang belum punya beban per trafo menampilkan kapasitas dan kondisi sistem listrik provinsinya.

## Berkas

| Berkas | Fungsi |
|---|---|
| `pantau_hdv_depo_gardu.html` | Halaman utama: tampilan, peta, dan data depo–gardu yang tertanam. |
| `survei.js` | Entri formulir F1–F3 dan perhitungan Hasil survei. |
| `api/survey.js` | Penyimpanan entri survei di Vercel Blob. |
| `middleware.js` | Kunci situs dengan kode akses. |
| `tools/gabung_beban_gi.py` | Menggabungkan data beban GI (xlsx PLN) ke data yang tertanam di halaman. |
| `tools/gabung_beban_dki.py` | Menggabungkan data GI, trafo, dan beban harian trafo PLN Distribusi Jakarta (`DATA GI DAN TRAFO.xlsx`) ke data yang tertanam di halaman. Aman dijalankan ulang. |
| `tools/gabung_penyulang.py` | Menambahkan beban puncak siang dan malam tiap penyulang 20 kV (lembar per UP3 berkas beban GI) ke data yang tertanam di halaman. |
| `tools/gabung_gardu_gi.py` | Menambahkan ringkasan gardu distribusi 20 kV per gardu induk (jumlah, kapasitas, sebaran beban, beban siang dan malam) ke data yang tertanam di halaman. |
| `tools/gabung_amr.py` | Menambahkan profil beban 15 menit tiap trafo gardu induk dari rekaman meter (`combined.xlsx`). Kode gardu di berkas meter dicocokkan ke gardu induk di peta (kode GL, kode GI, atau tabel `PETA` di skrip); hanya jam yang disimpan, tanpa tanggal. Meter yang kosong, macet, atau titiknya kurang dari 80% dibuang. |
| `tools/kota_gi.py` | Menambahkan kota/kabupaten tiap gardu induk yang punya beban harian (kolom CITY lembar GARDU INDUK berkas `DATA GI DAN TRAFO.xlsx`) sebagai saringan kota di tab Profil Beban Gardu. |
| `tools/impor_rekap.py` | Mengimpor rekap survei lapangan (Excel F1–F3 per regional) ke data tertanam (D.SV) sehingga langsung dihitung di Hasil Survei. Kode pool P01… diberi kode web N+wilayah+huruf (Kalimantan Barat P01 → **NKLBA**), kode asal disimpan. Identitas rahasia F1 (perusahaan, nama pool, alamat, koordinat, narasumber, HP) tidak dimuat; koordinat hanya untuk menghitung GI 20 kV terdekat. Pakai: `python3 -I tools/impor_rekap.py "Rekap ….xlsx" KLB --op-besar=P01` (`--op-besar` = kode pool rekap milik operator besar, karena rekap belum punya kolomnya). |
| `tools/gi_pontianak.py` | Memperbarui kapasitas/jumlah trafo GI 150/20 kV sekitar Pontianak sesuai tabel PLN (Sei Raya 3×60, Siantan 2×60, Cendana 30, Kota Baru 30+30+60, Senggiring/Mempawah 30+30+60 MVA) dan menambahkan GI Senggiring. |
| `tools/pulihkan_grid.py` | Memuat lagi data analisa grid tambahan (penyulang, beban harian trafo, gardu distribusi per GI, rekaman 15 menit, kota GI) dari versi halaman sebelum penyederhanaan. |
| `tools/seragam_gi.py` | Menyeragamkan nama dan sistem gardu induk, dan menyamakan nama/kapasitas GI di data depo dengan data GI. Aman dijalankan berulang. |
| `tools/kondisi_sistem.py` | Memuat kondisi sistem listrik provinsi dari laporan harian PLN (`tools/sistem_kalbar.json`: listrik yang dipakai, yang tersedia, sisa, status, rencana) ke data tertanam (D.SYS). Perbarui JSON lalu jalankan lagi tiap ada laporan baru; kartu di web menandai laporan yang lebih tua dari 3 hari. |
| `tools/ekspor_analisa.js` + `tools/laporan_pool.py` | Membuat dokumen Word *Analisa akhir pool* dari angka yang sama dengan tab 📑 Analisa akhir: `node tools/ekspor_analisa.js NKLBA analisa.json` lalu `python3 -I tools/laporan_pool.py analisa.json "Analisa akhir NKLBA.docx"` (butuh python-docx dan matplotlib). Dokumennya tidak disimpan di repo. |
| `tools/pilih_depo_berdata.py` | Mengisi beban gardu distribusi yang kosong dari berkas Excel. Bisa juga membatasi tampilan ke depo yang datanya ada; `--semua` menampilkan lagi seluruh depo dan gardu induk (keadaan sekarang). |
| `unduh.js` | Unduhan keluaran: Laporan Akhir (Word .docx + versi cetak), peta depo & gardu (.shp dalam .zip, GeoJSON), satu berkas Excel banyak lembar, dan formulir kertas F1–F3. Tanpa pustaka luar. |
| `tests/` | Uji otomatis. Tidak ikut ter-deploy. |

## Mulai survei dari daftar depo (hanya mode entri, tautan `#isi`)

Buka rincian depo (klik angka depo di Dasbor), lalu tekan **Mulai survei** di kolom paling kiri dan pilih slot pool (P1–P10) atau pool baru. Formulir F1 pool itu langsung terisi dari data depo (nama, lokasi, koordinat, pola operasi, gardu induk terdekat), dan menu Survei ikut berubah: pool tercatat berjalan, daftar tugasnya muncul, dan kartu depo menampilkan kemajuan truk dan lembar diary. Di panel **Skenario** depo itu muncul kolom entri armada (MDV rigid, HDV rigid, HDV tractor + trailer, parkir malam) yang tersimpan ke F1; jumlah truk, jarak harian, dan waktu parkir skenario lalu diambil dari F1, F2, dan diary, dan sumber tiap angka ditulis di bawahnya. Depo yang belum disurvei memakai 50 truk sebagai angka awal dan menyebutnya begitu. Sambungan depo ↔ pool (`depo_id`) termasuk identitas rahasia: server hanya mengirimkannya ke pemegang PIN.

## Entri data

Entri data berurutan dalam satu pool: **1 Data pool → 2 Data truk → 3 Diary 7 hari**. Tiap langkah berwarna (hijau selesai, kuning sebagian, abu belum) dan langkah berikutnya diberi label **Isi ini dulu**. Semua langkah tetap bisa dibuka kapan saja.

- **Data pool (F1)** dibagi lima bagian yang bisa dilipat, masing-masing dengan hitungan isian. "Simpan, lanjut ke data truk" membuka langkah 2.
- **Data truk (F2)**: daftar truk pool ada di kiri, tiap truk dengan tujuh kotak hari berwarna. "＋ Truk baru" membuka formulir truk; yang wajib hanya kelas. "Simpan, lanjut isi diary" membuka diary truk itu.
- **Diary 7 hari (F3)**: hari dipilih dengan tombol 1–7. Jam bisa diketik `0730`; "Dari" baris berikutnya terisi dari "Ke"; baris baru muncul sendiri. "Simpan, lanjut" berpindah ke hari berikutnya, lalu ke truk berikutnya yang diary-nya belum lengkap.

Pool tidak terbatas pada P1–P10. Kotak **Pool** bisa dicari: pilih pool survei, pilih salah satu depo di peta (pool baru tersambung ke depo itu), atau ketik nama pool yang belum terdata. Pool baru diberi kode `N` + 4 huruf/angka acak (misalnya `NK3F9`) supaya dua perangkat yang bekerja luring tidak membuat kode yang sama; nama pool tetap rahasia bagi pengunjung tanpa PIN.

## Pengaturan di Vercel

| Variabel | Fungsi | Bawaan |
|---|---|---|
| `SITE_CODE` | Kode akses situs | `1234` |
| `SURVEY_PIN` | PIN admin untuk mengunggah entri | `1234` |
| `BLOB_READ_WRITE_TOKEN` | Terisi otomatis saat gudang Vercel Blob disambungkan ke proyek | – |

Selama gudang Blob belum disambungkan, entri survei hanya tersimpan di perangkat yang mengisinya.

## Menjalankan uji

Perlu Node 18+ dan Playwright dengan Chromium.

```bash
npm install
```

```bash
bash tests/semua.sh
```

Uji kunci situs terhadap produksi:

```bash
bash tests/kunci-situs.sh
```

## Batasan data

- Kedua berkas Excel adalah data mentah PLN yang lebih rinci daripada yang ditampilkan dasbor. Berkasnya dikecualikan dari deploy lewat `.vercelignore`.
- Dasbor menampilkan seluruh depo (114) dan gardu induk (939). Data beban ada untuk 172 gardu induk (566 trafo), termasuk beban harian 220 trafo di 76 GI Jakarta dan sekitarnya selama 23 hari November 2026; 62 depo (seluruh 36 depo DKI) sudah punya beban GI. Depo dan GI lainnya diberi kelas “Data beban menyusul”.
- Beban harian trafo (%) = arus beban ÷ arus maksimum trafo. Dua nilai di berkas sumber yang jelas salah ketik (GI CSW, 417% dan 158% di antara nilai ±70%) tidak dipakai; `tools/gabung_beban_dki.py` mencetak nilai yang dibuang.
- Enam GI di berkas belum ada di peta (Cawang Baru, JGC, Karet Baru, Ketapang, Mampang Lama, Sunter) dan ditambahkan dengan koordinat dari berkas. Empat GI dicocokkan lewat nama lain di peta (Ciracas, Cireundeu, Grogol Baru, Bintaro Baru); koordinat GI Ciracas di berkas sama dengan GI Cipinang.
- Warna kuota di peta memakai skenario 50 truk listrik per depo dan bersifat indikatif.
- Kalimantan Barat belum punya data beban per trafo GI. Analisa grid untuk provinsi itu memakai kapasitas GI dan laporan harian sistem Khatulistiwa (hanya nilai jam terpadat siang dan malam; pemakaian setelah pukul 22.00 dianggap lebih rendah).
- Sisa daya sambungan PLN tiap pool belum diketahui; saran tambah daya dihitung seolah seluruh kebutuhan ngecas adalah tambahan.
- Angka di panel Proyeksi memakai asumsi yang bisa diubah; nilai awalnya perkiraan umum, bukan angka resmi.

## Data sumber PLN

Berkas Excel sumber (`DATA GI DAN TRAFO.xlsx`, `beban GI.xlsx`, `Gardu_Beban_Lokasi_JABAR.xlsx`, `combined.xlsx`) **tidak lagi disimpan di repo** dan diabaikan lewat `.gitignore`. Simpan di luar repo dan beri jalurnya saat menjalankan skrip di `tools/`. Berkas itu masih ada di riwayat commit lama, dan data hasil olahannya tetap tertanam di halaman (di belakang kunci kode situs). Selama repo ini publik, data tersebut tetap bisa dibaca orang lain; jadikan repo **private** untuk menutupnya.

## Unduhan (menu ⬇️ Unduh)

| Unduhan | Isi |
|---|---|
| Excel (.xlsx) | 13 lembar: diary harian, perjalanan, truk, pool, statistik survei (semua / kelas truk / pola operasi / pool), depo, statistik depo, gardu induk, trafo GI, gardu distribusi terdekat, sebaran gardu distribusi, kamus data. |
| Shapefile (.zip) | 5 lapisan WGS84: `depo`, `gardu_induk`, `gardu_distribusi_terdekat`, `gardu_distribusi_sebaran`, `transmisi`, masing-masing .shp/.shx/.dbf/.prj/.cpg, plus `BACA_SAYA.txt` berisi arti tiap atribut. |
| GeoJSON (.zip) | Lima lapisan yang sama. |
| Laporan Akhir (.docx / cetak PDF) | Laporan formal bergaya akademik yang disusun otomatis dari data saat tombol ditekan: ringkasan eksekutif, pendahuluan, metodologi (instrumen, asumsi, rumus), kemajuan pekerjaan terhadap sasaran 500 truk / 3.500 lembar / 8 komoditas / 3 operator, hasil dan pembahasan (jarak tempuh, parkir dan jendela pengisian, energi dan daya, kesiapan jaringan), kesimpulan dan rekomendasi, keterbatasan, lampiran per truk, dan daftar istilah. Tabel dan gambar bernomor, A4, Times New Roman 12. Nama perusahaan tidak dicantumkan (pool dirujuk dengan kode). Sumber angka: `window.svLaporan()` di `survei.js`; penyusun dokumen: `laporanIsi()` di `unduh.js`. |
| Formulir cetak | F1 profil pool, F2 daftar truk, F3 diary harian (mendatar) untuk dicetak atau disimpan sebagai PDF. |
| CSV | Diary harian, perjalanan, truk, pool, kamus data, statistik. |
