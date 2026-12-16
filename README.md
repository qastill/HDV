# Pantau HDV Depo–Gardu

Dasbor pemantauan untuk pekerjaan survei truk berat (MDV/HDV) dan pemetaan depo–gardu induk. Tayang di https://hdvproject.vercel.app dan dikunci dengan kode akses.

## Isi situs

Disederhanakan agar fokus ke tujuan RFP: **mengumpulkan travel diary 500 truk, memetakan depo dan gardu induk terdekat (jarak dan kapasitas MVA), lalu menghitung pola operasi, waktu ngecas paling efektif, dan kebutuhan listrik bila 100% truk listrik.** Data cukup diketik di Isi Survei, atau rekap Excel lapangan diimpor dengan `tools/impor_rekap.py`; hasilnya langsung dihitung ulang. Data yang sudah masuk: rekap **Kalimantan Barat** (3 pool di Pontianak dan Ambawang, 187 truk) dan **Pool Losarang** (NJBRA, Kabupaten Indramayu: 28 truk dump tanah urug, 196 lembar diary 3–11 Des, disusun dari log ritase perusahaan dengan `tools/impor_log_ritase.py`) dan **pool Kabupaten Cirebon** (NJBRB, Gebang: 20 truk wingbox jarak jauh yang punya travel diary, 140 lembar diary 5–16 Des, dimuat dengan `tools/impor_rantai.py`; 322 truk lain yang hanya tercatat di buku parkir tidak dimuat).

### Alur layar (tampilan utama, `layar.js`)

Situs dibuat sesederhana mungkin dan mengikuti empat pertanyaan RFP. Tiap pertanyaan dijawab di **satu layar saja**:

| Pertanyaan RFP | Layar |
|---|---|
| ① Bagaimana truk beroperasi? | **Truk tersurvei** (3 kartu pola operasi bergrafik: pelabuhan, quasi-shuttle, regional, dibuka dari angka capaian truk di Survei; kartu diketuk → layar pola sendiri berisi infografis jarak, hari kerja, hari jalan, malam di pool, tol, muatan, dan pintu ke pool tersurvei yang menjalankannya) dan **Detail truk** (per truk, diary 7 hari sebagai infografik) |
| ② Di mana depo, seberapa dekat ke gardu induk? | **Peta** (analisa depo ↔ gardu induk), **Depo dan gardu nasional** (rekap per provinsi, jarak depo ke gardu), **Gardu tumpuan depo**, **Detail depo** |
| ③ Berapa kapasitas gardu induk? | **Gardu induk**, **Kapasitas dan beban gardu induk** (nasional, per sistem kelistrikan) |
| ④ Kapan ngecas paling efektif, berapa daya bila 100% truk listrik? | **Pool** (juga profil pool dari formulir F1/F2, kelistrikan pool, temuan kunci, dan saran) |

```
[Unduh laporan] di kanan atas ── Unduh (Laporan akhir · Database · Presentasi · Peta)
Beranda ─┬─ Survei diary truk ─┬─ Truk tersurvei (3 kartu pola) ── Pola (#pola/Q) ── Pool pola itu ─┬─ baris truk ── Detail truk
         │                     │                                                                  └─ Gardu induk ── Lihat di peta
         │                     └─ Kelompok komoditas (8 kotak) ── Komoditas (#komoditas/1) ── Pool yang mengangkutnya
         └─ Peta depo dan gardu induk ─┬─ logo pool → Pool
                                       ├─ kotak gardu induk → kartu (beban, kuota, garis ke depo tumpuannya) → Gardu induk
                                       ├─ titik depo → kartu profil (nama, bidang usaha, pola; grafik jarak, beban GI, kebutuhan daya; garis ke GI) → Detail depo
                                       └─ Ringkasan tampilan ─┬─ Gardu tumpuan depo ── Gardu induk ── Detail depo
                                                              └─ Depo dan gardu nasional ─┬─ Depo anggota ASDEKI ── Detail depo
                                                                                          ├─ Rekap per provinsi ── Detail depo / Gardu induk
                                                                                          ├─ Jarak depo ke gardu ── Detail depo
                                                                                          ├─ Kapasitas dan beban gardu induk ── Gardu induk
                                                                                          └─ Gardu tumpuan depo
```

Aturannya:
- Satu informasi hanya ada di satu layar. Layar induk hanya memuat pintu (nama + warna status), tidak mengulang angka layar anak.
- Setiap simbol bisa diklik: ikon pintu, ikon kartu unduhan (langsung mengunduh), angka di Pool dan Detail truk (dibuka untuk melihat cara hitungnya), titik warna saringan truk, kotak gardu, titik depo, logo pool, dan keterangan peta (menyalakan/mematikan lapisan). Yang tidak bisa diklik tidak diberi simbol.
- Beranda hanya punya 2 pilihan besar: Survei diary truk dan Peta depo dan gardu induk. Unduhan ada di tombol **Unduh laporan** di kanan atas, di semua layar. Jejak (breadcrumb) dan satu tombol **← Kembali** di tiap layar; tiap layar punya tautan sendiri (`#survei`, `#peta`, `#pool/NKLBA`, `#pool/NKLBA/truk`, `#truk`, `#pola/Q`, `#komoditas`, `#komoditas/1`, `#truk/NKLBA-008`, `#gi/GI-KLM-0002`, `#gardu`, `#depo/DEPO-001`, `#jaringan/asdeki`, `#unduh`). Tautan lama (`#hasil`, `#rek`, `#mon`, `#grid`, `#rfp`, `#pola/semua`, `#analisa`) diarahkan ke layar yang sesuai.
- Layar **Pool** adalah satu dasbor layar penuh dengan 3 panel (di laptop/desktop: ① kiri atas, ② kanan atas, ③ lebar di bawah; tiap panel digulir sendiri dan halaman tidak bergulir. Di ponsel panel bertumpuk dan daftar truk digulir di dalam panelnya):
  - **① Profil pool**: judulnya **nama pool**, bukan kode. Nama disusun dari daftar pool atau lokasi asal rute utama truk-truknya (misalnya *Pool IT Pontianak (Siantan)*). Isinya poin formal bernomor dan bersimbol, tanpa narasi, dalam 4 kelompok:
    - A. Identitas: nama pool, kode survei, lokasi, bidang bisnis, komoditas, operator logistik besar;
    - B. Operasi: pola operasi, jam operasi, shift sopir, parkir malam di pool;
    - C. Armada: jumlah, komposisi (dengan diagram batang), bodi, kapasitas, merek, tahun buat;
    - D. Survei: truk dengan diary, lembar diary, periode, tanggal wawancara, persetujuan.

    Setiap poin bisa diketuk untuk membuka penjelasan dan sumber datanya. Lalu ada pintu ke gardu induk terdekat.
  - **② Insight** (poin per poin, tiap poin bisa diketuk untuk penjelasan rinci):
    - kesimpulan;
    - **Ringkasan status**: status elektrifikasi armada, **status kelistrikan pool** (cukup / perlu tambah daya / belum diketahui, dengan daya PLN dibanding kebutuhan), status gardu induk terdekat, truk pulang ke pool, jarak sehari, kecocokan truk;
    - **Bisakah pool ini menjadi tempat mengecas?**: jawaban, **syarat** bernomor (tambah daya PLN berapa kVA, jam mengecas di luar beban puncak, jumlah dan kelas pengisi daya, lahan, truk terbatas, pengajuan beban ke PLN, kendala sistem), **kapasitas** yang dibutuhkan bila semua truk listrik (energi per malam, daya bergilir/serentak, porsi kapasitas GI), dan **peta kecil** yang fokus ke gardu induk terdekat, logo pool, dan depo lain di gardu itu (koordinat pool tetap dirahasiakan);
    - **Arti status truk**: apa maksud *Cocok*, *Terbatas*, *Belum cocok*, dan *Belum ada catatan*, beserta jumlah truknya;
    - temuan kunci, plus grafik jam tiba 24 jam dengan pita beban puncak dan jendela mengecas;
    - kelistrikan pool (F1 bagian C), dengan daya tersambung PLN dibanding kebutuhan mengecas;
    - saran bernomor dan daftar hal yang belum diketahui.
  - **③ Profil per truk**: daftar menurun yang bisa digulir, urut dari hari terjauh. Tiap baris memuat nomor, truk (merek, jenis, bodi, kapasitas), rute utama, grafik jarak 7 hari dengan garis putus jangkauan satu kali isi baterai, km median, km terjauh, malam di pool, dan status. Saringan status di atasnya. Baris diketuk → Detail truk.

  Nama perusahaan, alamat, dan koordinat tetap dirahasiakan. Tautan lama `#pool/KODE/truk` dibuka sebagai layar Pool.
- **Detail truk** memakai konsep yang sama:
  - **① Profil truk**: semua isian formulir F2 sebagai poin bernomor bersimbol (identitas, bahan bakar, operasi dan rute), plus pindah ke truk sebelum/sesudah atau kembali ke semua truk pool;
  - **② Insight**: kotak **Kesimpulan** menjawab "bisakah truk ini menjadi truk listrik?":
    - status dan artinya dalam bahasa truk listrik: *Cocok* = bisa tanpa syarat tambahan; *Terbatas* = bisa, dengan syarat; *Belum cocok* = belum bisa bila hanya dicas di pool;
    - gauge pemakaian baterai di hari terjauh (energi = jarak × 1,2 kWh/km, dibanding baterai 450 kWh), dengan garis batas aman 80% (± 300 km) dan penanda hari biasa (median);
    - 7 hari catatan: batang jarak tiap hari terhadap garis batas aman dan garis isi penuh (± 375 km), plus tempat bermalam (pool / luar pool);
    - alasan bernomor: hari terjauh dan tujuan bongkarnya, sisa cadangan, berapa hari melewati batas aman, malam di pool, dan jarak terpanjang sebelum kembali ke pool bila malamnya di luar pool;
    - pilihan bila mau dijadikan truk listrik, dihitung dari data truk itu: baterai yang dibutuhkan agar hari terjauh ≤ 80% (dibulatkan ke 50 kWh), isi tambahan di tujuan/rute (kWh dan menit di pengisi cepat 120 kW), pengisian di tempat bermalam, atau penugasan ke rute ≤ 300 km; ditambah kelas pengisi daya di pool;
  - lalu arti tiap status, angka kunci (bisa diketuk untuk cara hitung), yang terlihat dari diary, dan ringkasan catatan perjalanan;
  - **③ Diary 7 hari**: grafik jarak dan hari-harinya bersebelahan.
    - Tiap hari dibuka dengan gambar rutenya. Hari yang berangkat dari pool dan kembali ke pool (pulang ke pool atau bermalam di pool) digambar **Pergi–pulang ke pool**: garis hijau tua berputar dari POOL melewati titik singgah bernomor lalu kembali ke POOL, dengan km tiap ruas. Hari lain digambar **Satu arah** (garis jingga): dari titik berangkat ke titik terakhir, dan bila tidak pulang ke pool ditutup dengan tempat bermalamnya (mis. rest area/SPBU). Jadi beda quasi-shuttle (kembali ke pool tiap hari) dan long haul (bermalam di jalan) terlihat langsung.
    - Di ponsel, titik singgah hanya bernomor dan namanya ditulis di daftar di bawah gambar.

  Tiap hari di catatan perjalanan punya **isian lengkap formulir F3**: kepala hari, penutup hari, dan tabel semua kolom perjalanan.
- Survei hanya memuat dua capaian bersimbol: **Truk tersurvei** (dari 500) dan **Kelompok komoditas** (dari 8; diketuk → layar sendiri berisi 8 kotak komoditas berikon, mana yang sudah dan mana yang belum, ditambah komoditas di luar 8 kelompok sasaran; kotak diketuk → layar komoditas: jumlah truk, jarak harian median, pola operasi, tujuan rute, dan pool yang mengangkutnya). Lembar catatan perjalanan dan operator besar tidak ditampilkan di layar (nama operator rahasia). Tidak ada lagi daftar yang membuka ke bawah: tiap pilihan membuka layar sendiri. Pool dibuka dari angka **Truk tersurvei** → pola → pool, lalu dari profil pool ke daftar truk dan detail truk.
- **Catatan perjalanan 7 hari** di Detail truk berupa infografik:
  - Grafik batang jarak per hari, dengan garis putus batas satu kali isi baterai (450 kWh ÷ 1,2 kWh/km ≈ 375 km). Batang merah berarti hari itu melewati batas. Di bawah tiap batang ada simbol tempat bermalam (pool, tempat lain, atau bulan bila tidak jalan). Batang bisa diketuk untuk membuka hari itu.
  - Tiap hari punya garis waktu 24 jam: mengemudi, berhenti (diwarnai menurut kegiatan: muat, bongkar, isi BBM, istirahat, antre, kembali ke pool, perbaikan, ganti sopir), dan parkir. Ikon truk bergerak dari berangkat pertama sampai tiba terakhir.
  - Di bawahnya ada langkah perjalanan bersimbol kegiatan, lencana **Tol** bila lewat tol, dan parkir malam. Mengetuk satu langkah menyorot ruasnya di garis waktu.
- Ponsel dulu: satu kolom, tombol besar, tanpa gulir mendatar. Ikon bergaris, ilustrasi beranda (truk masuk depo dan dicas dari gardu induk) dan animasi masuk yang halus; animasi dimatikan bila perangkat meminta gerak dikurangi.
- **Peta analisa** dibuat supaya terbaca sekali lihat:
  - Dua saringan lapisan: **Depo** (titik bulat berwarna) dan **Jaringan kelistrikan** (gardu induk = kotak putih bergaris biru tua yang terisi setinggi beban puncaknya, jalur transmisi biru per kV, gardu distribusi 20 kV). Peta dasar dibuat pucat supaya data menonjol.
  - Pilihan peta dasar **Peta | Satelit** (atas-tengah peta; kanan bawah di ponsel). Satelit = citra Esri World Imagery berikut nama tempat, dipakai untuk memeriksa sendiri apakah sebuah titik memang lahan truk. Tautan **Citra satelit** di kartu depo dan **Lihat lokasi ini di citra satelit** di Detail depo membuka `#peta/DEPO-…/sat`: citra titik itu pada zoom 18 dengan lingkaran 60 m, tanpa kartu yang menutupi lahannya.
  - Warna depo bisa menurut **Citra**: hasil cek citra satelit tiap depo (lihat "Cek citra satelit" di bagian data). Hijau = lahan truk atau terminal terlihat di titik; kuning = gudang berhalaman, atau fasilitasnya terlihat di dekat titik; merah = tidak terlihat lahan truk; putih = tertutup awan. Detail depo menampilkan hasilnya dan apa yang terlihat.
  - Saringan **Wilayah**: seluruh Indonesia, Jabodetabek, lima pulau besar (Sumatera, Jawa, Kalimantan, Sulawesi, Papua), Bali dan Nusa Tenggara, Maluku, atau satu provinsi. Peta, hitungan, dan insight ikut tersaring.
  - Saringan **Kota** (kota/kabupaten) mempersempit wilayah yang dipilih: pilihannya hanya kota/kabupaten yang punya depo atau gardu induk di wilayah itu, dengan jumlah deponya. Berlaku di Peta, Daftar, dan Jenis fasilitas depo, dan terbawa saat berpindah di antara ketiganya; mengganti wilayah mengembalikannya ke semua kota/kabupaten. Nama kota/kabupaten diseragamkan ("Kota X", "Kab. X") dari batas wilayah untuk 255 depo dan 940 gardu induk.
  - **Warna depo menurut** jarak ke gardu induk (bawaan: sampai 2 km hijau, 2–5 km kuning, 5–50 km merah, lebih dari 50 km abu-abu = di luar jangkauan gardu induk yang terdata), kuota gardu bila tiap depo memakai 50 truk listrik, atau cek citra satelit. Warna menurut pola operasi dihapus: pola depo yang belum disurvei hanya perkiraan dari jenis fasilitas. Pola operasi hanya ditampilkan untuk pool tersurvei (dari diary truknya).
  - Kotak **Insight** berubah saat peta digeser atau wilayah diganti. Isinya poin formal "Label : nilai" bersimbol, masing-masing langsung menaut ke layar rinciannya: jarak depo ke gardu induk (→ Jarak depo ke gardu), jenis fasilitas terbanyak (→ Jenis fasilitas depo), gardu induk beserta kapasitas dan beban (→ Kapasitas dan beban gardu induk), kuota gardu (→ Gardu tumpuan depo).
  - **Lihat daftar** membuka layar **Daftar depo dan gardu** (versi daftar dari peta): saringan wilayah yang sama, tab Depo dan Gardu induk, saringan per kelas warna, dikelompokkan per provinsi. Tiap baris menuju detailnya dan punya tanda lokasi untuk kembali ke peta tepat di titik itu.
  - Layar **Gardu tumpuan depo** berisi 125 GI yang menjadi gardu terdekat depo, diurutkan dari depo terbanyak dan bisa disaring per kuota. Layar **Gardu induk** mendaftar depo yang bertumpu padanya. Kartu depo di peta dan **Detail depo** dibuka dengan **profil**: simbol jenis fasilitas, nama tempat seperti di peta publik, perusahaan bila tertulis, bidang usaha (diturunkan dari jenis fasilitas), lokasi, sumber data, lalu dua grafik kecil (jarak ke gardu induk pada skala 0–2–5–50 km, beban puncak gardu terhadap batas 80%). Kartu depo di peta punya tombol **Petunjuk arah di Google Maps** dan Detail depo punya tautan yang sama di baris Lokasi: membuka Google Maps (aplikasi di ponsel) dengan rute dari lokasi pengguna ke titik depo (`https://www.google.com/maps/dir/?api=1&destination=lat,lon`). Hanya untuk depo dari peta publik; koordinat pool tersurvei tetap rahasia. Kartu peta tidak lagi memuat perkiraan: pola dan sektor depo yang belum disurvei, serta kebutuhan daya bila 50 truk listrik, dihapus dari kartu depo dan kartu gardu. Depo yang sudah menjadi pool tersurvei tetap tanpa nama (identitas responden dirahasiakan), dan nama badan usaha migas tidak ditampilkan. Daftar dan rekap tetap memakai kode depo. **Detail depo** juga berisi kesimpulan (hanya bila sudah bisa dinilai; depo yang gardunya belum punya data beban tidak diberi kesimpulan), kebutuhan daya dan energi bila 50 truk listrik, sisa kuota GI, GI alternatif, gardu distribusi, dan penyulang terdekat.
  - Layar **Depo dan gardu nasional** (pintu di kotak ringkasan peta) memuat data nasional yang diminta RFP, dihitung dari data yang sama dengan peta:
    - **Daftar depo dan gardu** dan **Jenis fasilitas depo** (`#jaringan/fasilitas`; tautan lama `#jaringan/pola` membuka layar ini): gambaran nasional 255 depo menurut jenis fasilitas, masing-masing bisa dibuka sampai deponya. Tabel **Sebaran per pulau dan provinsi** memuat lima pulau besar dan dua gugus kepulauan, tiap pulau diikuti semua provinsinya (38 provinsi; yang belum punya depo terpetakan tetap tampil) dengan jumlah depo dan jenis fasilitas terbanyak. Mengetuk nama provinsi menyaring layar ke provinsi itu dan merincinya per kabupaten/kota; mengetuk nama kabupaten/kota menyaring ke sana. Pola dan sektor perkiraan untuk depo yang belum disurvei tidak ditampilkan; pola pool tersurvei berasal dari diary.
    - **Depo anggota ASDEKI** (`#jaringan/asdeki`): 115 depo kontainer anggota Asosiasi Depo Kontainer Indonesia di 11 kota, dikelompokkan per DPW. 51 anggota sudah punya titik di peta dan menaut ke Detail depo-nya; 64 belum punya titik dan hanya dicatat ("belum ada titik"). Kapasitas (TEUs), fasilitas, dan jenis kontainer hanya tampil bila benar-benar diisi di sumber. Kartu depo di peta dan Detail depo menyebut **Anggota ASDEKI** beserta DPW-nya (dan kapasitas bila diisi). Kartu **Kaitan dengan pemetaan depo dan pool truk** menjelaskan gunanya: depo kontainer adalah tujuan tetap truk trailer kontainer (ambil dan kembalikan kontainer kosong), tempat truk antre, sehingga menjadi calon lokasi pengisian daya seperti pool; daftar asosiasi menambah depo yang tidak ada di peta publik; anggota tanpa titik menjadi daftar kerja lapangan. Cara pencocokannya di bagian data.
    - **Rekap per provinsi**: 37 provinsi yang punya depo atau gardu induk. Tiap baris berisi jumlah depo, jumlah gardu induk, dan kapasitas MVA. Bila dibuka: data beban gardu, tiga gardu terbesar, median dan jarak terjauh depo ke gardu induk, serta daftar depo provinsi itu.
    - **Jarak depo ke gardu**: jarak ke gardu induk (tegangan tinggi) untuk 255 depo dan jarak ke titik 20 kV (tegangan menengah) terdekat, masing-masing dikelompokkan per jarak, plus tabel statistik. Titik 20 kV diukur dua tingkat: gardu distribusi terdekat bila lokasinya terdata (17 depo), selain itu rel 20 kV di gardu induk terdekat (226 depo); 12 depo di luar jangkauan tidak diberi titik 20 kV. Layar menyebut tingkat mana yang dipakai.
    - **Kapasitas dan beban gardu induk**: kapasitas per sistem kelistrikan (14 sistem), kelompok beban puncak untuk 172 gardu yang datanya ada, perbandingan siang dan malam, plus tabel statistik.
  - Daftar, rekap, dan tabel menyebut depo dengan kodenya (`DEPO-001`); nama tempat dan perusahaan hanya muncul di profil depo (kartu peta dan Detail depo). Depo yang menjadi pool tersurvei tidak pernah ditampilkan dengan nama perusahaan; layar Pool memakai nama pool yang disusun dari lokasi asal rute truknya.
- Depo yang belum disurvei tetap tampil di peta. Koordinat pool tidak dimuat (rahasia), jadi logo pool diletakkan di samping gardu induk terdekatnya.

Data survei masuk lewat rekap Excel lapangan (`tools/impor_rekap.py`). Formulir isian F1–F3 masih ada untuk keadaan darurat lewat tautan `…/pantau_hdv_depo_gardu.html#isi` (mode entri, tampilan lama); di luar mode itu tampilan lama tidak terlihat.

**Lewat tol.** Tiap perjalanan F3 punya isian **Lewat tol? (Y/T)** dan **Ruas/gerbang tol**:
- Isian ini ada di formulir web, di lampiran formulir Laporan Akhir, dan di unduhan perjalanan.
- Di rekap Excel, isiannya berupa dua kolom di ujung lembar "F3 Singgah": `Lewat tol (Y/T)` dan `Ruas/gerbang tol`. Pengimpor membaca kolom ini menurut judulnya.
- **Pola ditetapkan per truk, bukan per pool.** Satu pool bisa punya truk quasi-shuttle dan truk regional sekaligus. Kode pola truk diambil dari rekap (F2). Pengimpor lalu mengubah regional → quasi-shuttle bila diary truk itu menunjukkan semua malam parkir di pool dan hanya satu tujuan bongkar selama seminggu; truk tanpa diary mengikuti truk lain dengan tujuan rute yang sama. Kode asal disimpan di `pola_asal`. Aturan ini hanya satu arah (quasi-shuttle dari rekap tidak diubah). Di profil pool, baris **Pola operasi** menampilkan campurannya per truk, dan pernyataan pengelola di F1 ditulis di sampingnya.
- **Daftar truk di layar Pool mengikuti klasifikasi asal.** Bila Pool dibuka dari layar pola (mis. *Regional multi-tujuan*), panel *Profil per truk* hanya menampilkan truk berpola itu (NKLBB: 44 dari 75 truk), dengan catatan "Hanya truk … : N dari M truk pool ini". Bila dibuka dari layar komoditas, hanya truk komoditas itu. Tombol di atas daftar (*Semua · 75*, *Regional multi-tujuan · 44*, *Quasi-shuttle · 31*) bisa mengganti saringan. Navigasi truk sebelum/sesudah di Detail truk tetap di dalam saringan itu ("1 dari 31 truk quasi-shuttle"). Panel Insight (kesimpulan dan kebutuhan listrik) tetap dihitung untuk seluruh pool, karena pengisi daya dipasang per pool. Pool yang dibuka langsung atau dari peta menampilkan semua truk.
- **Komoditas juga per truk**: satu komoditas utama per truk (F2). Diary perjalanan tidak mencatat muatan per perjalanan. Pool bisa mengangkut beberapa komoditas; capaian 8 kelompok dihitung dari truk.
- Layar tiap pola (`#pola/P`, `#pola/Q`, `#pola/R`) menampilkan porsi perjalanan dan jarak yang lewat tol, dihitung hanya dari perjalanan yang isian tolnya terisi. Bila belum ada yang terisi, tertulis "belum dicatat".
- Rekap 187 truk yang sudah masuk (3 pool Kalimantan Barat) belum memakai kolom ini, jadi perjalanannya terhitung belum dicatat, bukan "tidak lewat tol".

**Satu aturan hitung di semua tab.** Listrik semalam = rata-rata jumlah kebutuhan semua truk per malam selama diary (1,2 kWh/km ÷ 0,9), disesuaikan ke jumlah armada pool. Daya = listrik semalam ÷ lama waktu ngecas di luar jam padat (22.00 sampai truk berangkat, dibatasi 4–10 jam) ÷ 0,95. Ukuran charger tiap truk (22/30/60/120/180 kW) dihitung dari hari terjauhnya. Sambungan PLN pool dianggap sudah dipakai kegiatan pool, jadi tidak dikurangkan dari kebutuhan. Truk yang memakai lebih dari 80% baterai pada hari terjauhnya ditandai 🟡 *baterai mepet*.

**Nama gardu induk seragam** di Jawa dan Kalimantan (`tools/seragam_gi.py`): tanpa awalan GI/GIS/GITET di data, GIS/GITET jadi akhiran, sistem Kalimantan Barat = Khatulistiwa, dan nama serta kapasitas GI di data depo selalu sama dengan peta. GI yang belum punya beban per trafo menampilkan kapasitas dan kondisi sistem listrik provinsinya.

## Berkas

| Berkas | Fungsi |
|---|---|
| `pantau_hdv_depo_gardu.html` | Halaman utama: tampilan, peta, dan data depo–gardu yang tertanam. |
| `survei.js` | Entri formulir F1–F3 (mode entri) dan seluruh perhitungan hasil survei yang dipakai layar dan unduhan. |
| `api/survey.js` | Penyimpanan entri survei di Vercel Blob. |
| `middleware.js` | Kunci situs dengan kode akses. |
| `tools/gabung_beban_gi.py` | Menggabungkan data beban GI (xlsx PLN) ke data yang tertanam di halaman. |
| `tools/gabung_beban_dki.py` | Menggabungkan data GI, trafo, dan beban harian trafo PLN Distribusi Jakarta (`DATA GI DAN TRAFO.xlsx`) ke data yang tertanam di halaman. Aman dijalankan ulang. |
| `tools/gabung_penyulang.py` | Menambahkan beban puncak siang dan malam tiap penyulang 20 kV (lembar per UP3 berkas beban GI) ke data yang tertanam di halaman. |
| `tools/gabung_gardu_gi.py` | Menambahkan ringkasan gardu distribusi 20 kV per gardu induk (jumlah, kapasitas, sebaran beban, beban siang dan malam) ke data yang tertanam di halaman. |
| `tools/gabung_amr.py` | Menambahkan profil beban 15 menit tiap trafo gardu induk dari rekaman meter (`combined.xlsx`). Kode gardu di berkas meter dicocokkan ke gardu induk di peta (kode GL, kode GI, atau tabel `PETA` di skrip); hanya jam yang disimpan, tanpa tanggal. Meter yang kosong, macet, atau titiknya kurang dari 80% dibuang. |
| `tools/kota_gi.py` | Menambahkan kota/kabupaten tiap gardu induk yang punya beban harian (kolom CITY lembar GARDU INDUK berkas `DATA GI DAN TRAFO.xlsx`) sebagai saringan kota di tab Profil Beban Gardu. |
| `tools/impor_log_ritase.py` | Mengimpor data survei yang disusun enumerator dari **log ritase perusahaan** (Excel "Data Survei HDV - Pool … P01": lembar Ringkasan, F2 Truk Sampel, F3 Travel Diary). Lembar Kunci Nopol tidak dibaca. Isian F1 yang tidak ada di Excel diambil dari formulir F1 bertanda tangan lewat JSON kecil (contoh `tools/f1_losarang.json`, tanpa identitas rahasia; pengimpor menolak JSON yang memuat perusahaan, nama pool, alamat, koordinat, narasumber, atau HP). Tujuh hari diary dipilih dengan `--hari` (Losarang: 3, 4, 7–11 Des, sama dengan formulir F3 PDF; data 1–2 Des di Excel tidak dimuat). Truk yang tidak muncul di log pada hari itu dicatat tidak jalan. Odometer tidak tercatat, jadi diisi dari jarak perkiraan yang dijumlahkan sejak hari ke-1; isian `jarak_est` membuat layar Pool dan diary truk menandai jaraknya sebagai perkiraan. `--samar` mengganti nama perusahaan dan klien di kolom Dari/Ke (Losarang: nama pool yang memuat inisial perusahaan → "Pool", nama klien proyek → "Proyek pabrik semen"; daftar penggantinya diberikan saat impor, tidak disimpan di repo). Foto dokumentasi pool (`foto/NJBRA-*.jpg`) sudah disamarkan (pelat nomor, nomor pintu, nama perusahaan), diperkecil ke 900×1200 tanpa EXIF/GPS, lalu didaftarkan di isian F1 `foto` dan tampil di bagian **E. Dokumentasi lapangan** profil pool. |
| `tools/impor_rantai.py` | Mengimpor basis data survei berformat **rantai perjalanan** (Excel "HDV_P02_database_upload": lembar pool, truk, rantai_perjalanan). Lembar buku_parkir dan kamus_data tidak dimuat, dan hanya truk dengan `ada_diary` = Ya yang masuk. Isian F1 dari JSON kecil tanpa identitas rahasia (contoh `tools/f1_p02.json`); koordinat pool di Excel hanya dipakai untuk gardu induk 20 kV terdekat dan jarak dari/ke pool, lalu dibuang. Tiap truk mendapat 7 hari berturut-turut yang paling banyak tercakup diary-nya (tanpa melewati tanggal data terakhir); perjalanan masuk ke lembar tanggal berangkatnya, tiba lewat tengah malam ditulis "+1", hari OFF dicatat tidak jalan (libur). Diary tidak mencatat km, jadi jarak tiap perpindahan ditaksir dari titik perkiraan nama tempat (`tools/tempat_jawa.json`, ±5–10 km) × faktor jalan 1,3, penyeberangan Merak–Bakauheni 0 km darat; isian `jarak_est` = `diary` membuat layar menandai sumbernya "Travel diary sopir" dan jaraknya perkiraan. `--samar` mengganti nama pool yang disurvei dan nama klien di nama tempat (daftar diberikan saat impor, tidak disimpan di repo). |
| `tools/impor_rekap.py` | Mengimpor rekap survei lapangan (Excel F1–F3 per regional) ke data tertanam (D.SV) sehingga langsung dihitung di Hasil Survei. Kode pool P01… diberi kode web N+wilayah+huruf (Kalimantan Barat P01 → **NKLBA**), kode asal disimpan. Identitas rahasia F1 (perusahaan, nama pool, alamat, koordinat, narasumber, HP) tidak dimuat; koordinat hanya untuk menghitung GI 20 kV terdekat. Pakai: `python3 -I tools/impor_rekap.py "Rekap ….xlsx" KLB --op-besar=P01` (`--op-besar` = kode pool rekap milik operator besar, karena rekap belum punya kolomnya). Rekap susulan yang kodenya mulai lagi dari P01 untuk pool lain diimpor dengan `--geser=N` (rekap kedua Kalimantan Barat: `--geser=1 "--kawasan=Ambawang, ruas Siantan–Tayan"` → P01 = **NKLBB**, P02 = **NKLBC**; pool lama tidak disentuh). `--kawasan` = kawasan pool (bukan alamat); bagian sebelum koma ditambahkan ke nama pool di layar. Kolom dibaca menurut judul, jadi urutannya bebas. Nama perusahaan yang terbawa ke diary (kolom Dari/Ke, lokasi parkir) diganti "Pool"; plat nomor tidak dimuat. **Pola operasi** tiap truk diperiksa terhadap diary: truk yang di rekap berkode regional (R) tetapi tiap malam yang tercatat parkir di pool dan bongkarnya di paling banyak satu tujuan tetap ditetapkan quasi-shuttle (Q), sesuai kategori RFP; kode asalnya disimpan di `pola_asal` dan ditampilkan di Detail truk. Truk berkode R tanpa diary mengikuti truk berdiary dengan rute tujuan yang sama. |
| `tools/cek_citra.py` | Cek citra satelit depo. `lembar DIR` mengunduh citra tiap titik dan menyusun lembar buta (hanya kode depo) untuk dinilai; `gabung` memasukkan hasil `tools/cek_citra_depo.csv` ke data tertanam (`cs`, `csc`); `hapus "Overture Maps"` menghapus depo bersumber itu yang hasilnya D/E dan mencatatnya di `tools/cek_citra_dihapus.csv`. |
| `tools/gi_pontianak.py` | Memperbarui kapasitas/jumlah trafo GI 150/20 kV sekitar Pontianak sesuai tabel PLN (Sei Raya 3×60, Siantan 2×60, Cendana 30, Kota Baru 30+30+60, Senggiring/Mempawah 30+30+60 MVA) dan menambahkan GI Senggiring. |
| `tools/pulihkan_grid.py` | Memuat lagi data analisa grid tambahan (penyulang, beban harian trafo, gardu distribusi per GI, rekaman 15 menit, kota GI) dari versi halaman sebelum penyederhanaan. |
| `tools/seragam_gi.py` | Menyeragamkan nama dan sistem gardu induk, dan menyamakan nama/kapasitas GI di data depo dengan data GI. Aman dijalankan berulang. |
| `tools/kondisi_sistem.py` | Memuat kondisi sistem listrik provinsi dari laporan harian PLN (`tools/sistem_kalbar.json`: listrik yang dipakai, yang tersedia, sisa, status, rencana) ke data tertanam (D.SYS). Perbarui JSON lalu jalankan lagi tiap ada laporan baru; kartu di web menandai laporan yang lebih tua dari 3 hari. |
| `tools/ekspor_analisa.js` + `tools/laporan_pool.py` | Membuat dokumen Word *Analisa akhir pool* dari angka yang sama dengan tab 📑 Analisa akhir: `node tools/ekspor_analisa.js NKLBA analisa.json` lalu `python3 -I tools/laporan_pool.py analisa.json "Analisa akhir NKLBA.docx"` (butuh python-docx dan matplotlib). Dokumennya tidak disimpan di repo. |
| `tools/overture_tarik.py` + `tools/tambah_depo_overture.py` | Menambah depo truk se-Indonesia dari Overture Maps Places. Yang pertama mengunduh kandidat dan batas wilayah (hanya blok data yang menyentuh Indonesia, ±0,6 GB; perlu `pyarrow`, `requests`, `shapely`); yang kedua menyaring nama, membuang kembaran, mengisi provinsi dan kabupaten/kota dari batas wilayah, gardu induk terdekat, serta perkiraan pola dan sektor, lalu menulisnya ke data halaman. Aman dijalankan ulang. |
| `tools/impor_asdeki.py` | Memasukkan basis data anggota ASDEKI (CSV) ke data halaman: `python3 tools/impor_asdeki.py asdeki.csv cocok.json wil.pkl`. `cocok.json` = kandidat tempat Overture Maps bernama mirip, `wil.pkl` = batas wilayah dari `overture_tarik.py`. Menggabungkan baris kembar, mencari titik (koordinat ASDEKI → depo peta bernama sama → tempat Overture bernama sama di kota dan provinsi yang sama), menandai depo peta yang sudah ada (`as`), menambah depo baru, dan menulis daftar anggota (D.ASD). Titik yang gagal cek citra dicatat di `TOLAK_TITIK`. Kontak tidak dibaca. Aman dijalankan ulang; jalankan `kab_kota.py` dan `cek_citra.py gabung` sesudahnya (nilai citra disimpan per kode depo, jadi periksa kode depo baru bila urutannya berubah). |
| `tools/kab_kota.py` | Mengisi kabupaten/kota yang seragam (`kab`) untuk tiap depo dan gardu induk dari batas wilayah yang sama (`wil.pkl`), plus daftar kabupaten/kota → provinsi (D.KAB) untuk saringan Kota. Jalankan lagi setelah `tambah_depo_overture.py`. Aman dijalankan ulang. |
| `tools/pilih_depo_berdata.py` | Mengisi beban gardu distribusi yang kosong dari berkas Excel. Bisa juga membatasi tampilan ke depo yang datanya ada; `--semua` menampilkan lagi seluruh depo dan gardu induk (keadaan sekarang). |
| `layar.js` | Tampilan utama: alur Beranda → Survei / Peta (tombol Unduh di kanan atas) → Pool → Truk / Gardu induk, peta sederhana, ikon dan animasi. |
| `unduh.js` | Unduhan keluaran: Laporan Akhir (Word .docx + PDF, lampiran formulir F1–F3), Presentasi (.pptx), Excel banyak lembar, peta (.shp + GeoJSON dalam satu .zip). Tanpa pustaka luar. |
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
- **Depo: 255 titik di 35 provinsi, dari tiga sumber.** 37 depo kontainer baru dari basis data anggota ASDEKI (lihat butir ASDEKI di bawah); sisanya 218 titik dari peta publik: 90 depo (17 provinsi) berasal dari Google Places (114 titik di 18 provinsi sebelum cek citra satelit, 24 dihapus). 128 depo berasal dari Overture Maps (183 titik sebelum cek citra satelit, 55 dihapus; lihat butir berikut). Ke-183 titik itu berasal dari Overture Maps Places rilis 2026-11-18 (data terbuka, lisensi CDLA Permissive 2.0; batas provinsi dan kabupaten/kota dari Overture Divisions, ODbL): dari 2,14 juta tempat usaha di Indonesia hanya diambil yang namanya tegas menyebut fasilitas truk (terminal BBM 89, pangkalan/terminal/parkiran truk 32, depo kontainer dan dry port 13, pool/garasi truk 9 = keyakinan tinggi) atau perusahaan angkutan truk (EMKL dan trucking 40 = keyakinan sedang). Kurir paket, agen kargo, bus, dealer, bengkel, rumah makan “depot”, depo air minum, dan sejenisnya dibuang; kembaran dengan depo awal (jarak di bawah 300 m atau nama sama) dibuang. Ini **bukan sensus**: belum ada daftar resmi pool truk nasional, dan pool yang tidak tercantum di peta daring tidak akan muncul. Kalimantan Tengah, Sulawesi Barat, dan Papua Pegunungan belum punya depo terpetakan. Dua belas depo berjarak lebih dari 50 km dari gardu induk yang terdata (umumnya sistem kelistrikan setempat di pulau kecil dan Papua); depo itu dicatat tanpa gardu tumpuan (gardu terdata terdekat tetap disimpan di `gi_jauh_km`/`gi_jauh_n`), tidak masuk median jarak, dan kuotanya tidak dinilai.
- **Anggota ASDEKI (`tools/impor_asdeki.py`).** Basis data anggota Asosiasi Depo Kontainer Indonesia (121 baris, 115 depo setelah 6 baris kembar digabung) dicocokkan dengan peta. Titik depo diambil berurutan: (1) koordinat dari ASDEKI (26 depo); (2) depo di peta yang namanya sama dan berjarak kurang dari 30 km dari pusat kota anggota (4); (3) tempat di Overture Maps yang namanya diawali nama yang sama, masih buka, bukan toko/rumah makan/sekolah dan sejenisnya, dalam 30 km dari pusat kota dan di provinsi yang sama (21, termasuk satu yang dicocokkan manual karena salah ketik di sumber: "Arya Manggal" = "Arya Manggala"). Anggota yang sudah ada di peta tidak ditambah lagi (nama sama dalam 8 km, atau koordinat ASDEKI kurang dari 120 m dari titik peta); 9 depo peta diberi tanda anggota. 37 depo baru (17 dari koordinat ASDEKI, 20 dari titik Overture; DKI Jakarta 17, Jawa Timur 11, Jawa Tengah 4, Sumatera Utara 4, Sumatera Selatan 1) dicek citra satelit dengan lembar buta: A 28, B 4, C 5. Lima titik yang gagal (D/E: jalan raya, permukiman, lahan kosong, gedung kantor tepi tol, pertokoan pusat kota) tidak dipakai, sehingga 64 anggota belum punya titik. Kapasitas 2.500 TEUs dengan semua fasilitas "Ya" muncul di 101 dari 121 baris dan berbeda antar-baris kembar depo yang sama, jadi dianggap isian bawaan formulir dan tidak ditampilkan; hanya 14 depo yang kapasitasnya diisi dan 18 yang fasilitasnya diisi. Kolom kontak (telepon, WhatsApp, email) tidak dibaca, dan berkas CSV asli tidak disimpan di repo.
- **Cek citra satelit (`tools/cek_citra.py`).** Nama dan kategori di peta publik tidak membuktikan ada lahan truk: alamat "PT EMKL …" sering hanya kantor di ruko atau rumah, dan titik "Terminal BBM …" kadang jatuh di kantor cabang di kota lain. Jadi tiap titik dilihat pada citra Esri World Imagery zoom 18 (petak ±300 m), dengan lembar **buta** (hanya kode depo, tanpa nama) supaya penilaian tidak terbawa nama. Yang dinilai radius ±60 m dari titik: A lahan truk/kontainer atau terminal tangki terlihat; B gudang atau pabrik berhalaman; C titik meleset sedikit (fasilitasnya terlihat di dekatnya); D tidak ada lahan truk (kantor, ruko, rumah); E titik jatuh di jalan, air, atau lahan kosong; X tertutup awan. Penilaian ragu ditinjau ulang satu per satu, dan titik bernama terminal BBM dilihat lagi pada petak 1,2 km (kompleks tangki dalam ±400 m = C). Hasil 297 titik: A 142, B 35, C 38, D 69, E 10, X 3. **55 titik Overture Maps berhasil D/E dihapus** dari daftar depo (pool trucking kontainer 14, pangkalan truk 14, pool trucking umum 13, terminal BBM 12, depo kontainer dan dry port 2) dan dicatat di `tools/cek_citra_dihapus.csv` berikut koordinatnya, supaya bisa dimasukkan lagi bila lokasi yang benar didapat. **24 titik Google Places berhasil D/E juga dihapus** (pool trucking umum 14, pangkalan truk 4, depo kontainer 3, pool trucking kontainer 2, logistik semen 1) dan dicatat di berkas yang sama; jadi 79 titik dihapus dan 218 tersisa (A 142, B 35, C 38, X 3). Hasil per titik ada di `tools/cek_citra_depo.csv`. Batasnya: citra bisa berumur beberapa tahun, truk yang sedang keluar tidak terlihat, dan kelas B (gudang) belum tentu pool; kepastian tetap dari survei lapangan (F1).
- Dasbor menampilkan seluruh depo (255) dan gardu induk (940). Provinsi gardu induk di Tanah Papua mengikuti pemekaran (Papua Barat Daya, Papua Tengah). Data beban ada untuk 172 gardu induk (566 trafo), termasuk beban harian 220 trafo di 76 GI Jakarta dan sekitarnya selama 23 hari November 2026; 86 depo sudah punya beban GI. Depo dan GI lainnya diberi kelas “Data beban menyusul”.
- Beban harian trafo (%) = arus beban ÷ arus maksimum trafo. Dua nilai di berkas sumber yang jelas salah ketik (GI CSW, 417% dan 158% di antara nilai ±70%) tidak dipakai; `tools/gabung_beban_dki.py` mencetak nilai yang dibuang.
- Enam GI di berkas belum ada di peta (Cawang Baru, JGC, Karet Baru, Ketapang, Mampang Lama, Sunter) dan ditambahkan dengan koordinat dari berkas. Empat GI dicocokkan lewat nama lain di peta (Ciracas, Cireundeu, Grogol Baru, Bintaro Baru); koordinat GI Ciracas di berkas sama dengan GI Cipinang.
- Warna kuota di peta memakai skenario 50 truk listrik per depo dan bersifat indikatif.
- Kalimantan Barat belum punya data beban per trafo GI. Analisa grid untuk provinsi itu memakai kapasitas GI dan laporan harian sistem Khatulistiwa (hanya nilai jam terpadat siang dan malam; pemakaian setelah pukul 22.00 dianggap lebih rendah).
- Sisa daya sambungan PLN tiap pool belum diketahui; saran tambah daya dihitung seolah seluruh kebutuhan ngecas adalah tambahan.
- Angka di panel Proyeksi memakai asumsi yang bisa diubah; nilai awalnya perkiraan umum, bukan angka resmi.

## Data sumber PLN

Berkas Excel sumber (`DATA GI DAN TRAFO.xlsx`, `beban GI.xlsx`, `Gardu_Beban_Lokasi_JABAR.xlsx`, `combined.xlsx`) **tidak lagi disimpan di repo** dan diabaikan lewat `.gitignore`. Simpan di luar repo dan beri jalurnya saat menjalankan skrip di `tools/`. Berkas itu masih ada di riwayat commit lama, dan data hasil olahannya tetap tertanam di halaman (di belakang kunci kode situs). Selama repo ini publik, data tersebut tetap bisa dibaca orang lain; jadikan repo **private** untuk menutupnya.

## Unduhan (layar Unduh)

| Kartu | Berkas | Isi |
|---|---|---|
| 📄 Laporan akhir | Word (.docx) dan PDF (halaman cetak → Simpan sebagai PDF) | Laporan formal yang disusun otomatis dari data saat tombol ditekan: ringkasan eksekutif, pendahuluan, metodologi, kemajuan terhadap sasaran (500 truk / 3.500 lembar / 8 komoditas / 3 operator), hasil dan pembahasan, kesimpulan dan rekomendasi, keterbatasan; lampiran rincian per truk, daftar istilah, dan **formulir survei F1–F3** (semua isian dan pilihan jawabannya). |
| 🗂️ Database | Excel (.xlsx) | 13 lembar: diary harian, perjalanan, truk, pool, statistik survei, depo, statistik depo, gardu induk, trafo GI, gardu distribusi terdekat, sebaran gardu distribusi, kamus data. |
| 🖥️ Presentasi | PowerPoint (.pptx, 16:9) | Dibangkitkan dari data yang sama dengan laporan: sampul, empat pertanyaan dan jawabannya, capaian, operasi per pola, grafik jarak dan jam tiba, kebutuhan daya bila 100% listrik, pasokan sistem, rekomendasi, tindak lanjut. |
| 📍 Peta | Shapefile + GeoJSON (.zip) | 5 lapisan WGS84 (`depo`, `gardu_induk`, `gardu_distribusi_terdekat`, `gardu_distribusi_sebaran`, `transmisi`) dalam .shp/.shx/.dbf/.prj/.cpg, salinan GeoJSON di folder `geojson/`, dan `BACA_SAYA.txt`. |

Semua berkas dibuat di peramban tanpa pustaka luar.
