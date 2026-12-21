#!/usr/bin/env python3
"""Tambah pool truk hasil audit cakupan (Google Places + usulan tim) ke D.DP.

    python3 -I tools/impor_pool_audit.py DIR/wil.pkl [Gardu_Beban_Lokasi_JABAR.xlsx]

Masukan: tools/pool_audit_places.csv (93 baris). Isinya sudah lolos cek citra satelit:
    citra L = lahan truk/trailer/kontainer terlihat di titik  -> cek citra A, keyakinan tinggi
    citra C = lahan berisi truk terlihat di dekat titik        -> cek citra C, keyakinan sedang
Cara mendapatkannya (Desember 2026):
- Google Places API (New) Text Search di 21 wilayah industri/pelabuhan, kotak 0,06 derajat, enam kueri
  (pool truk, garasi truk, pool trailer kontainer, pangkalan truk, perusahaan trucking, ekspedisi truk):
  5.344 tempat. Disaring: masih buka, nama menyebut pool/garasi/pangkalan/parkiran/depo + truk, bukan kurir,
  bus, travel, rental mobil, balai lelang mobil, depo air minum; tidak dalam 300 m dari depo yang sudah ada.
- Ditambah 11 pool usulan tim (koordinat dari tautan Google Maps).
- 546 titik dinilai di citra Esri World Imagery zoom 17 dengan lembar buta (hanya kode, tanpa nama), seperti
  tools/cek_citra.py. Hanya L dan C yang masuk berkas ini; kembar dalam 60 m digabung.
Jenis fasilitas dari nama (aturan tools/tambah_depo_overture.py, lalu: trailer/kontainer/depo -> pool trucking
kontainer, pangkalan/parkiran -> pangkalan truk, lainnya pool trucking umum). Pola dan sektor dari jenis, sama
dengan depo lain (dipakai hitungan skenario). Gardu induk terdekat seperti tools/tambah_depo_overture.py; di wilayah
data gardu distribusi Jabar sekalian gardu distribusi berbeban terdekat (tools/pilih_depo_berdata.py) dan jumlah,
kVA, serta sisa kVA gardu dalam 1 km (aturan yang sama dengan depo awal). Hasil cek citra ditulis juga ke
tools/cek_citra_depo.csv. Aman diulang: depo dengan source_id dari berkas ini dibuang dulu.
Setelah ini jalankan tools/kab_kota.py DIR/wil.pkl.
"""
import csv, json, math, os, re, sys, warnings
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tambah_depo_overture import Wilayah, hav, kab, kelas, PROV, POLA, SEKTOR, JAUH_KM

HTML = 'pantau_hdv_depo_gardu.html'
DIR = os.path.dirname(os.path.abspath(__file__))
MASUK = os.path.join(DIR, 'pool_audit_places.csv')
CITRA = os.path.join(DIR, 'cek_citra_depo.csv')
TIM = 'Google Maps (usulan tim)'
# usulan tim: nama perusahaan dan jenis yang diketahui dari pengecekan (KMDI = PT K Line Mobaru Diamond Indonesia, car carrier)
INFO = {'Semen Indonesia Logistik': ('PT Semen Indonesia Logistik', 'Logistik semen / curah'),
        'KMDI': ('PT K Line Mobaru Diamond Indonesia', 'Pool car carrier'),
        'Graha Trans': ('PT Grahaprima Suksesmandiri Tbk', None)}
JENIS_POLA = {'Depo kontainer': 'P', 'Dry port / depo kontainer': 'P', 'Pool trucking kontainer': 'P', 'Terminal BBM / tanker': 'Q',
              'Pool dump truck / curah': 'Q', 'Logistik semen / curah': 'Q', 'Pool car carrier': 'Q'}
JENIS_SEKTOR = {'P': 'K', 'Terminal BBM / tanker': 'E', 'Pool car carrier': 'V', 'Pool dump truck / curah': 'M', 'Logistik semen / curah': 'M'}
KOSONG = ['gd_nama', 'gd_kode', 'gd_jarak_m', 'gd_kva', 'gd_beban_pct', 'gd_kategori', 'penyulang', 'gi_nama', 'gi_trafo_mva', 'gi_siang_pct',
          'gi_malam_pct', 'gi_sisa_mva', 'gd_n_1km', 'gd_kva_1km', 'gd_sisa_kva_1km', 'gd_lat', 'gd_lon']


def jenis(n):
    k = kelas(n)
    if k: return k[0]
    if re.search(r'trail+er|container|kontainer|peti ?kemas|\bdepo\b', n, re.I): return 'Pool trucking kontainer'
    if re.search(r'pangkalan|parkir', n, re.I): return 'Pangkalan truk'
    return 'Pool trucking umum'


def rapi(n):
    n = re.sub(r'\s+', ' ', n).strip()
    n = re.sub(r'^PT\.\s*', 'PT ', n)
    return 'Garasi truk (nama tidak tercantum)' if n.lower() == 'garasi' else n


def pt(n):
    m = re.search(r'\b(PT|CV)\.?\s+([^-–(/]+)', n)
    if not m: return ''
    return m.group(1).upper() + ' ' + re.sub(r'(\s+(garasi|pool|depo))+$', '', m.group(2).strip().rstrip('.'), flags=re.I)


def gardu_1km(R, ix, d):
    """Jumlah gardu dalam 1 km (tanpa koordinat bermasalah), kVA dan sisa kVA (hanya gardu yang datanya lengkap)."""
    num = lambda v: v if isinstance(v, (int, float)) else None
    n = kva = sisa = 0
    for r in R:
        la, lo = num(r[ix['LATITUDE']]), num(r[ix['LONGITUDE']])
        if la is None or lo is None or abs(la - d['lat']) > 0.012 or abs(lo - d['lon']) > 0.012: continue
        if r[ix['STATUS_KOORDINAT']] != 'VALID': continue
        f = str(r[ix['FLAG_ANOMALI']] or '')
        if 'KOORDINAT' in f or hav(d['lat'], d['lon'], la, lo) > 1.0: continue
        n += 1
        if 'KAPASITAS' in f: continue
        k = num(r[ix['KAPASITAS_KVA']]) or 0; p = num(r[ix['PERSEN_BEBAN']])
        kva += k
        if p is not None: sisa += k * max(0, 1 - p / 100)
    return n, round(kva), math.floor(sisa)          # depo awal membulatkan sisa kVA ke bawah


def main():
    W = Wilayah(sys.argv[1]); xlsx = sys.argv[2] if len(sys.argv) > 2 else None
    rows = list(csv.DictReader(open(MASUK, encoding='utf-8')))
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    sid = {r['source_id'] for r in rows}
    lama = [d for d in D['DP'] if d.get('source_id') not in sid]
    GI = [g for g in D['GI'] if g.get('lat') is not None]
    no = max(int(d['id'].split('-')[1]) for d in lama)
    baru, lewat = [], []
    for r in sorted(rows, key=lambda r: (float(r['lon']), float(r['lat']))):
        la, lo = float(r['lat']), float(r['lon'])
        dekat = min(((hav(la, lo, d['lat'], d['lon']), d) for d in lama if d.get('lat') is not None), key=lambda t: t[0])
        if dekat[0] < 0.12:
            lewat.append((r['nama'], dekat[1]['id'], round(dekat[0] * 1000))); continue
        nama = rapi(re.sub(r'\s*\([^)]*\)$', '', r['nama']) if r['asal'] != 'Google Places' else r['nama'])
        per, jn = next(((p, j) for k, (p, j) in INFO.items() if r['nama'].startswith(k) or k in r['nama']), ('', None))
        jn = jn or jenis(nama); pola = JENIS_POLA.get(jn, 'R')
        prov = W.cari('region', lo, la); no += 1
        d = dict(nama=nama, perusahaan=per or pt(nama), lat=round(la, 7), lon=round(lo, 7), lokasi=kab(W.cari('county', lo, la)),
                 provinsi=PROV.get(prov, prov) or '', tipe_fasilitas=jn, pola_operasi_iesr=POLA[pola],
                 keyakinan='tinggi' if r['citra'] == 'L' else 'sedang', source_id=r['source_id'],
                 sumber='Google Places' if r['asal'] == 'Google Places' else TIM,
                 komoditas_indikatif=SEKTOR[JENIS_SEKTOR.get(jn, JENIS_SEKTOR.get(pola, 'G'))], jumlah_truk='', id=f'DEPO-{no:03d}')
        d.update({k: None for k in KOSONG})
        km, g = min(((hav(la, lo, g['lat'], g['lon']), g) for g in GI), key=lambda t: t[0])
        d.update(gi_id=g['id'], gi_n=g['n'], gi_km=round(km, 2), gi_v=g.get('v'), gi_mva=g.get('mva'), gi_ld=g.get('ld'),
                 gi_ldmax=g.get('ldmax'), gi_lat=g['lat'], gi_lon=g['lon'], siap='A' if km <= 5 else 'B' if km <= 10 else 'C')
        if km > JAUH_KM:
            d.update(gi_jauh_km=d['gi_km'], gi_jauh_n=d['gi_n'], siap='C')
            d.update({k: None for k in ('gi_id', 'gi_n', 'gi_km', 'gi_v', 'gi_mva', 'gi_ld', 'gi_ldmax', 'gi_lat', 'gi_lon')})
        d['_c'] = r['citra']; baru.append(d)

    if xlsx:                                       # gardu distribusi (hanya ada untuk sebagian Jawa Barat)
        import openpyxl
        from pilih_depo_berdata import gardu_berbeban, num
        warnings.simplefilter('ignore')
        jb = [d for d in baru if d['provinsi'] == 'Jawa Barat']
        best = gardu_berbeban(xlsx, jb)
        wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)
        it = wb['DATA_GARDU'].iter_rows(values_only=True); ix = {h: i for i, h in enumerate(next(it))}; R = list(it); wb.close()
        isi = 0
        for d in jb:
            if not best[d['id']]: continue
            jarak, r = best[d['id']]
            siang, malam, daya = num(r['GI_PERSEN_SIANG']), num(r['GI_PERSEN_MALAM']), num(r['GI_DAYA_MVA'])
            n1, k1, s1 = gardu_1km(R, ix, d)
            d.update(gd_nama=str(r['NAMA_GARDU']), gd_kode=str(r['KODE_GARDU']), gd_jarak_m=round(jarak), gd_kva=r['KAPASITAS_KVA'],
                     gd_beban_pct=round(r['PERSEN_BEBAN'], 1), gd_kategori=r['KATEGORI_BEBAN'], penyulang=r['PENYULANG'] or '',
                     gi_nama=r['GARDU_INDUK'] or '', gi_trafo_mva=daya,
                     gi_siang_pct=round(siang, 1) if siang is not None else None, gi_malam_pct=round(malam, 1) if malam is not None else None,
                     gi_sisa_mva=round(daya * (1 - max(siang, malam or 0) / 100), 1) if daya and siang is not None else None,
                     gd_n_1km=n1, gd_kva_1km=k1, gd_sisa_kva_1km=s1, gd_lat=r['LATITUDE'], gd_lon=r['LONGITUDE'])
            isi += 1
        print(f'gardu distribusi terisi: {isi} dari {len(jb)} depo baru di Jawa Barat')

    cit = [c for c in csv.DictReader(open(CITRA, encoding='utf-8')) if c['id'] not in {d['id'] for d in D['DP'] if d.get('source_id') in sid}]
    kol = ['id', 'kelas', 'dekat', 'yakin', 'hasil', 'catatan']
    for d in baru:
        c = d.pop('_c')
        d['cs'], d['csc'] = ('A', 'lahan truk/trailer/kontainer terlihat di titik') if c == 'L' else ('C', 'lahan berisi truk terlihat di dekat titik')
        cit.append(dict(id=d['id'], kelas='L' if c == 'L' else 'K', dekat='0' if c == 'L' else '1', yakin='2', hasil=d['cs'], catatan=d['csc']))
    w = csv.DictWriter(open(CITRA, 'w', encoding='utf-8', newline=''), fieldnames=kol); w.writeheader(); w.writerows(cit)

    D['DP'] = lama + baru
    out = json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    open(HTML, 'w', encoding='utf-8').write(s[:m.start(2)] + out + s[m.end(2):])
    import collections
    print(f'{len(rows)} baris; {len(baru)} depo baru ({baru[0]["id"]}–{baru[-1]["id"]}); total {len(D["DP"])} depo')
    for x in lewat: print('  sudah ada (<120 m):', x)
    for judul, f in (('citra', lambda d: d['cs']), ('jenis', lambda d: d['tipe_fasilitas']), ('provinsi', lambda d: d['provinsi']), ('siap', lambda d: d['siap'])):
        print(judul, collections.Counter(map(f, baru)).most_common())


if __name__ == '__main__':
    main()
