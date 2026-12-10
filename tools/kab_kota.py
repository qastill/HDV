#!/usr/bin/env python3
"""Isi kabupaten/kota yang seragam (field `kab`) untuk tiap depo (D.DP) dan gardu induk (D.GI).

    python3 tools/kab_kota.py DIR/wil.pkl          # wil.pkl = keluaran tools/overture_tarik.py

Dipakai saringan "Kota/kabupaten" di Peta, Daftar, dan Pola dan sektor. Nama diambil dari batas wilayah
(titik di dalam poligon kabupaten/kota), lalu diseragamkan: "Kota X", "Kab. X", dan untuk Jakarta "Jakarta X".
Nama di sumbernya tidak seragam ("Bekasi" = kota, "Kab Bekasi", "Kabupaten Bandung", dua "Tasikmalaya"), jadi:
awalan Kota/Kabupaten dipakai bila ada; tanpa awalan, kembarannya yang berawalan menentukan; dua nama persis
sama dalam satu provinsi = yang lebih kecil luasnya kota; sisanya kota bila ada di daftar kota otonom.
Sekalian menulis D.KAB = {kabupaten/kota: provinsi} untuk mengelompokkan pilihan saringan.
Aman diulang. Jalankan lagi setelah tools/tambah_depo_overture.py.
"""
import collections, json, pickle, re, sys
import shapely

HTML = 'pantau_hdv_depo_gardu.html'
KOTA = set('''Banda Aceh|Langsa|Lhokseumawe|Sabang|Subulussalam|Binjai|Gunungsitoli|Medan|Padangsidimpuan|Padang Sidempuan|Padangsidempuan|
Pematangsiantar|Pematang Siantar|Sibolga|Tanjungbalai|Tanjung Balai|Tebing Tinggi|Bukittinggi|Padang|Padang Panjang|Padangpanjang|Pariaman|Payakumbuh|Sawahlunto|Solok|
Dumai|Pekanbaru|Batam|Tanjungpinang|Tanjung Pinang|Jambi|Sungai Penuh|Bengkulu|Lubuklinggau|Lubuk Linggau|Pagar Alam|Palembang|Prabumulih|
Pangkalpinang|Pangkal Pinang|Bandar Lampung|Metro|Cilegon|Serang|Tangerang|Tangerang Selatan|Bandung|Banjar|Bekasi|Bogor|Cimahi|Cirebon|
Depok|Sukabumi|Tasikmalaya|Magelang|Pekalongan|Salatiga|Semarang|Surakarta|Tegal|Yogyakarta|Batu|Blitar|Kediri|Madiun|Malang|Mojokerto|
Pasuruan|Probolinggo|Surabaya|Denpasar|Bima|Mataram|Kupang|Pontianak|Singkawang|Palangka Raya|Palangkaraya|Banjarbaru|Banjarmasin|
Balikpapan|Bontang|Samarinda|Tarakan|Bitung|Kotamobagu|Manado|Tomohon|Gorontalo|Palu|Makassar|Palopo|Parepare|Pare-Pare|Baubau|Bau-Bau|Kendari|
Ambon|Tual|Ternate|Tidore Kepulauan|Jayapura|Sorong'''.replace('\n', '').split('|'))
KOTA_PROV = {'Banjar': 'ID-JB'}                    # Kota Banjar hanya di provinsi ini; di provinsi lain "Banjar" = kabupaten


def pecah(n):
    """nama mentah -> (jenis 'kota'|'kab'|None, nama dasar)"""
    n = n.strip()
    m = re.match(r'(?:Kota|City of)\s+(.+)$', n) or re.match(r'(.+?)\s+City$', n)
    if m: return 'kota', m.group(1)
    m = re.match(r'(?:Kabupaten|Kab\.?)\s+(.+)$', n) or re.match(r'(.+?)\s+Regency$', n)
    if m: return 'kab', m.group(1)
    return None, n


def seragam(C):
    """C = [(nama, kode provinsi, geometri)] -> daftar nama seragam, urutan sama."""
    P = [pecah(n) for n, r, g in C]
    grup = collections.defaultdict(list)
    for i, ((j, b), (n, r, g)) in enumerate(zip(P, C)): grup[(r, b)].append(i)
    out = [None] * len(C)
    for (r, b), I in grup.items():
        tahu = {P[i][0] for i in I if P[i][0]}
        bebas = [i for i in I if not P[i][0]]
        for i in I:
            if P[i][0]: out[i] = P[i][0]
        if r == 'ID-JK':
            for i in bebas: out[i] = 'jkt'
        elif len(bebas) == 1 and tahu:             # kembarannya berawalan: yang ini jenis satunya
            out[bebas[0]] = 'kab' if 'kota' in tahu else 'kota'
        elif len(bebas) == 2:                      # dua nama persis sama: yang lebih kecil = kota
            a, c = sorted(bebas, key=lambda i: C[i][2].area)
            out[a], out[c] = 'kota', 'kab'
        else:
            for i in bebas: out[i] = 'kota' if b in KOTA and KOTA_PROV.get(b, r) == r else 'kab'
    return [b if j == 'jkt' else ('Kota ' if j == 'kota' else 'Kab. ') + b for j, (_, b) in zip(out, P)]


def main():
    W = pickle.load(open(sys.argv[1], 'rb'))
    C = [(n, r, shapely.from_wkb(g)) for j, n, r, g in W if j == 'county']
    nama = seragam(C)
    n_kota = sum(x.startswith('Kota ') for x in nama)
    print(f'{len(C)} kabupaten/kota: {n_kota} kota, {sum(x.startswith("Kab. ") for x in nama)} kabupaten, {len(C) - n_kota - sum(x.startswith("Kab. ") for x in nama)} wilayah Jakarta')
    ganda = [k for k, v in collections.Counter(nama).items() if v > 1]
    if ganda: sys.exit('nama seragam tidak unik: ' + ', '.join(ganda))
    tree = shapely.STRtree([g for n, r, g in C]); semua = set(nama)

    def cari(lon, lat):
        p = shapely.Point(lon, lat)
        i = tree.query(p, predicate='within')
        if len(i): return nama[i[0]]
        j = tree.nearest(p)                        # titik di garis pantai/dermaga: wilayah terdekat (maks ±10 km)
        return nama[j] if tree.geometries[j].distance(p) < 0.09 else ''

    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    R = {r: {'Daerah Khusus Ibukota Jakarta': 'DKI Jakarta', 'Daerah Istimewa Yogyakarta': 'DI Yogyakarta'}.get(n, n) for j, n, r, g in W if j == 'region'}
    prov = {nama[i]: R.get(C[i][1], '') for i in range(len(C))}
    for kunci in ('DP', 'GI'):
        kosong = beda = 0
        for x in D[kunci]:
            if x.get('lat') is None or x.get('lon') is None: x['kab'] = ''; kosong += 1; continue
            x['kab'] = cari(x['lon'], x['lat']); kosong += not x['kab']
            if kunci == 'DP' and x.get('sumber') == 'Google Places' and ',' in (x.get('lokasi') or ''):
                lama = x['lokasi'].split(',')[-1].strip()      # kendali: depo awal sudah punya kabupaten/kota dari alamatnya
                if lama != x['kab'] and lama in semua:          # di garis batas: alamat yang dipakai
                    beda += 1; print(f"  {x['id']}: batas wilayah '{x['kab']}', dipakai alamatnya '{lama}'"); x['kab'] = lama
        print(f'{kunci}: {len(D[kunci])} titik, {len({x["kab"] for x in D[kunci] if x["kab"]})} kabupaten/kota, {kosong} tanpa kabupaten/kota' + (f', {beda} memakai alamat' if kunci == 'DP' else ''))
    D['KAB'] = {k: prov[k] for k in sorted({x['kab'] for kunci in ('DP', 'GI') for x in D[kunci] if x['kab']})}   # kabupaten/kota -> provinsi
    out = json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    open(HTML, 'w', encoding='utf-8').write(s[:m.start(2)] + out + s[m.end(2):])


if __name__ == '__main__':
    main()
