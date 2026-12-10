#!/usr/bin/env python3
"""Tambah depo truk se-Indonesia dari Overture Maps Places ke D.DP.

    python3 tools/tambah_depo_overture.py DIR/kandidat.json DIR/wil.pkl     # keluaran tools/overture_tarik.py

Yang dimasukkan hanya tempat yang NAMANYA menyebut fasilitas truk secara tegas (pool/garasi/pangkalan/parkiran
truk, depo kontainer, dry port, terminal BBM, terminal barang) = keyakinan tinggi, atau perusahaan angkutan truk
(trucking, EMKL, sewa truk berbadan usaha) = keyakinan sedang. Kurir paket, agen kargo, bus/travel, dealer,
bengkel, rumah makan "depot", depo air minum, kolam renang dan sejenisnya dibuang.
Pola operasi dan sektor adalah PERKIRAAN dari jenis fasilitas (aturan yang sama dengan 114 depo awal):
kontainer/dry port -> Pelabuhan; BBM, dump truck, curah, car carrier -> Quasi-shuttle; lainnya -> Regional.
Provinsi dan kabupaten/kota diambil dari batas wilayah (titik di dalam poligon); gardu induk = yang terdekat
garis lurus di D.GI; bila jaraknya lebih dari 50 km depo dicatat tanpa gardu tumpuan (gi_jauh_km/gi_jauh_n
menyimpan gardu terdata terdekat). Depo lama (Google Places) tidak diubah; depo Overture lama dibuang dulu (aman diulang).
Sekalian: provinsi gardu induk di Tanah Papua disesuaikan ke pemekaran (dari batas wilayah yang sama).
"""
import collections, json, math, pickle, re, sys
import shapely

HTML = 'pantau_hdv_depo_gardu.html'
SUMBER = 'Overture Maps'
JAUH_KM = 50
I = re.I
TRK = r'\b(truk|truck|trucks|trailer|trailler|trucking|tronton)\b'
TOLAK = re.compile(r'renang|swim|villa|vila\b|resort|hotel|billiard|bilyar|biliar|\bbus\b|\bbis\b|travel|taxi|taksi|damri|shuttle|club|\bbar\b|resto|cafe|kafe|kopi|coffee|\bspa\b|water ?park|kolam|air minum|isi ulang|galon|makan|warung|bakso|soto|\bmie\b|nasi|ayam|sate|seafood|bangunan|keramik|food ?truck|mainan|\btoy|miniatur|\brc\b|diecast|bengkel|service|servis|repair|perbaikan|spare ?part|suku cadang|onderdil|\bban\b|karoseri|dealer|showroom|jual|bekas|leasing|kredit|finance|asuransi|insurance|\bbank\b|sekolah|\bsd\b|\bsmp\b|\bsma\b|\bsmk\b|masjid|gereja|\bpura\b|apotek|klinik|salon|laundry|cuci|wash|ojek|ojol|gojek|grab\b|rental mobil|sewa mobil|rent ?car|pariwisata|wisata|\btour|jne\b|j&t|jnt\b|sicepat|\btiki\b|pos indonesia|kantor pos|ninja|anteraja|lion parcel|id express|wahana|shopee|lazada|pulsa|ponsel|\bcell|komputer|\bkost?\b|perumahan|residence|apartment|apartemen|griya|futsal|badminton|bulu ?tangkis|\bgym\b|fitness|lanud|lanal|pangkalan (utama|angkatan|udara|tni)|\bmotor\b|\bmobil\b|honda|yamaha|suzuki|toyota|daihatsu|mitsubishi|\bhino\b|isuzu|ud trucks|scania|volvo|fuso|truck ?stop|snack|\bkue\b|\broti\b|catering|katering|event|party|music|musik|studio|photo|foto|barber|asosiasi|persatuan|paguyuban|komunitas|koperasi|serikat|organda|aptrindo|\bdp[cdp]\b|mania|lovers|fans|pindah|pick ?up|pickup|packup|l300|engkel|\bbox\b|murah|\bcall\b|\bwa\b|\bhp\b|\d{7,}|kutus|dppu|aviation|aviasi|hydrant|bandara|airport|lapangan terbang|angkutan (kota|umum|desa|pedesaan|penumpang)|kereta|\bkai\b|stasiun|sampah|\bpln\b|polda|polres|kodim|kpu\b|bulog|kementerian|dinas|kapal', I)
KAT_TOLAK = {'auto_dealer', 'truck_dealer', 'truck_repair', 'automotive_repair', 'swimming_pool', 'restaurant'}
BADAN = r'\b(pt|cv|ud)\b'


def kelas(s):
    """Nama tempat -> (tipe fasilitas, pola, sektor, keyakinan) atau None."""
    if not s or TOLAK.search(s): return None
    c = lambda p: re.search(p, s, I)
    kont, truk = c(r'kontainer|container|peti ?kemas|petikemas|kontener'), c(TRK)
    if c(r'dry ?port'): return ('Dry port / depo kontainer', 'P', 'K', 'tinggi')
    if kont and c(r'\b(depo|depot|yard)\b') and not c(r'terminal peti ?kemas|container terminal'): return ('Depo kontainer', 'P', 'K', 'tinggi')
    if c(r'\b(tbbm|terminal bbm|terminal bahan bakar|fuel terminal|integrated terminal|depot? (bbm|pertamina)|pertamina depot?)\b'):
        return ('Terminal BBM / tanker', 'Q', 'E', 'tinggi')
    dump = c(r'dump ?truc?k|dumptruck')
    if c(r'\b(pool|garasi|pangkalan|depo|depot)\b'):
        if dump: return ('Pool dump truck / curah', 'Q', 'M', 'tinggi')
        if c(r'\b(tangki|tanker)\b') and truk: return ('Terminal BBM / tanker', 'Q', 'E', 'tinggi')
        if c(r'car ?carrier'): return ('Pool car carrier', 'Q', 'V', 'tinggi')
        if c(r'semen|cement|batu ?bara|coal|pasir|curah') and truk: return ('Logistik semen / curah', 'Q', 'M', 'tinggi')
        if kont: return ('Pool trucking kontainer', 'P', 'K', 'tinggi')
        if c(r'pangkalan'): return ('Pangkalan truk', 'R', 'G', 'tinggi') if truk else None
        if truk: return ('Pool trucking umum', 'R', 'G', 'tinggi')
        if c(r'\bpool\b') and c(r'ekspedisi|expedisi|logisti|\bcargo\b|\bkargo\b|angkutan barang|armada'): return ('Pool trucking umum', 'R', 'G', 'sedang')
        return None
    if c(r'\b(parkir|parkiran|terminal)\b') and truk:
        return ('Pool trucking kontainer', 'P', 'K', 'tinggi') if kont else ('Pangkalan truk', 'R', 'G', 'tinggi')
    if c(r'terminal (angkutan )?barang'): return ('Pangkalan truk', 'R', 'G', 'tinggi')
    if c(r'\bemkl\b') or (kont and truk): return ('Pool trucking kontainer', 'P', 'K', 'sedang')
    if dump and c(BADAN): return ('Pool dump truck / curah', 'Q', 'M', 'sedang')
    if c(r'\btrucking\b'): return ('Pool trucking umum', 'R', 'G', 'sedang')
    if c(r'(sewa|rental) (truk|truck|trailer|tronton)|(truk|truck|trailer) (sewa|rental)') and c(BADAN): return ('Pool sewa truk & alat berat', 'R', 'G', 'sedang')
    if c(r'(angkutan|pengangkutan) (truk|truck)|angkutan barang') and c(BADAN): return ('Pool trucking umum', 'R', 'G', 'sedang')
    return None


POLA = {'P': 'Pelabuhan', 'Q': 'Quasi-shuttle', 'R': 'Regional multi-purpose'}
SEKTOR = {'K': 'General cargo ekspor-impor (kontainer)', 'G': 'General cargo (belum teridentifikasi)', 'M': 'Material konstruksi / curah',
          'E': 'Energi (BBM)', 'V': 'Kendaraan & suku cadang'}
PROV = {'Daerah Khusus Ibukota Jakarta': 'DKI Jakarta', 'Daerah Istimewa Yogyakarta': 'DI Yogyakarta'}
norm = lambda n: re.sub(r'\b(pt|cv|tbk|persero|ud)\b|[^a-z0-9]', '', (n or '').lower())


def hav(a, b, c, d):
    p = math.pi / 180
    return 12742 * math.asin(math.sqrt(math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2))


def kembar(a, b):
    """Dua titik dianggap fasilitas yang sama."""
    d = hav(a['lat'], a['lon'], b['lat'], b['lon']); x, y = norm(a['nama']), norm(b['nama'])
    if d < 0.3: return True
    if a['tipe_fasilitas'] == b['tipe_fasilitas'] == 'Terminal BBM / tanker' and d < 3: return True
    return d < 8 and (x == y or (min(len(x), len(y)) > 8 and (x in y or y in x)))


class Wilayah:
    def __init__(s, path):
        W = pickle.load(open(path, 'rb'))
        s.t = {}
        for jenis in ('region', 'county'):
            L = [(n, shapely.from_wkb(g)) for j, n, r, g in W if j == jenis]
            s.t[jenis] = ([n for n, g in L], shapely.STRtree([g for n, g in L]))
    def cari(s, jenis, lon, lat):
        nama, tree = s.t[jenis]; p = shapely.Point(lon, lat)
        i = tree.query(p, predicate='within')
        if len(i): return nama[i[0]]
        j = tree.nearest(p)                       # titik di garis pantai/dermaga: ambil wilayah terdekat (maks ±10 km)
        return nama[j] if tree.geometries[j].distance(p) < 0.09 else None


def kab(n):
    if not n: return ''
    n = re.sub(r'^(Kabupaten|Kab\.?)\s+', 'Kab. ', n); m = re.match(r'(.+) Regency$', n)
    return 'Kab. ' + m.group(1) if m else n


def main():
    R = json.load(open(sys.argv[1])); W = Wilayah(sys.argv[2])
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    lama = [d for d in D['DP'] if d.get('sumber') != SUMBER]
    GI = [g for g in D['GI'] if g.get('lat') is not None]

    for g in GI:                                   # pemekaran provinsi di Tanah Papua
        if g.get('pr') in ('Papua', 'Papua Barat'):
            p = W.cari('region', g['lon'], g['lat'])
            if p and p != g['pr']: print(f"  GI {g['n']}: {g['pr']} -> {p}"); g['pr'] = p

    calon = []
    for r in R:
        if r.get('st') in ('permanently_closed', 'temporarily_closed') or r.get('kp') in KAT_TOLAK: continue
        k = kelas(r['n'])
        if not k or r['c'] < (0.3 if k[3] == 'sedang' else 0.2): continue
        prov = W.cari('region', r['x'], r['y'])
        if not prov: continue                      # di laut / di luar Indonesia
        calon.append(dict(nama=r['n'].strip(), perusahaan='', lat=round(r['y'], 7), lon=round(r['x'], 7), lokasi=kab(W.cari('county', r['x'], r['y'])),
                          provinsi=PROV.get(prov, prov), tipe_fasilitas=k[0], pola_operasi_iesr=POLA[k[1]], keyakinan=k[3], source_id=r['id'],
                          sumber=SUMBER, komoditas_indikatif=SEKTOR[k[2]], jumlah_truk='', _c=r['c']))
    calon.sort(key=lambda d: (d['keyakinan'] != 'tinggi', -d['_c'], d['source_id']))
    baru = []
    for d in calon:
        if any(kembar(d, x) for x in lama) or any(kembar(d, x) for x in baru): continue
        baru.append(d)
    urut = {p: i for i, p in enumerate(dict.fromkeys(d['provinsi'] for d in sorted(baru, key=lambda d: d['lon'])))}
    baru.sort(key=lambda d: (urut[d['provinsi']], d['lokasi'], d['lon']))
    no = max(int(d['id'].split('-')[1]) for d in lama)
    KOSONG = ['gd_nama', 'gd_kode', 'gd_jarak_m', 'gd_kva', 'gd_beban_pct', 'gd_kategori', 'penyulang', 'gi_nama', 'gi_trafo_mva', 'gi_siang_pct',
              'gi_malam_pct', 'gi_sisa_mva', 'gd_n_1km', 'gd_kva_1km', 'gd_sisa_kva_1km', 'gd_lat', 'gd_lon']
    for d in baru:
        no += 1; d.pop('_c'); d['id'] = f'DEPO-{no:03d}'
        d.update({k: None for k in KOSONG})
        km, g = min(((hav(d['lat'], d['lon'], g['lat'], g['lon']), g) for g in GI), key=lambda x: x[0])
        d.update(gi_id=g['id'], gi_n=g['n'], gi_km=round(km, 2), gi_v=g.get('v'), gi_mva=g.get('mva'), gi_ld=g.get('ld'), gi_ldmax=g.get('ldmax'),
                 gi_lat=g['lat'], gi_lon=g['lon'], siap='A' if km <= 5 else 'B' if km <= 10 else 'C')
    luar = 0
    for d in lama + baru:                          # gardu induk terdata terdekat lebih dari 50 km: depo tidak dianggap bertumpu padanya
        if d.get('gi_km') is not None and d['gi_km'] > JAUH_KM:
            d.update(gi_jauh_km=d['gi_km'], gi_jauh_n=d['gi_n'], siap='C')
            d.update({k: None for k in ('gi_id', 'gi_n', 'gi_km', 'gi_v', 'gi_mva', 'gi_ld', 'gi_ldmax', 'gi_lat', 'gi_lon')})
        luar += d.get('gi_jauh_km') is not None
    D['DP'] = lama + baru
    out = json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    open(HTML, 'w', encoding='utf-8').write(s[:m.start(2)] + out + s[m.end(2):])

    print(f'{len(calon)} lolos saringan, {len(baru)} depo baru setelah buang kembar; total {len(D["DP"])} depo')
    for judul, f in (('jenis', lambda d: (d['tipe_fasilitas'], d['keyakinan'])), ('pola', lambda d: d['pola_operasi_iesr']), ('provinsi', lambda d: d['provinsi'])):
        print(judul, collections.Counter(map(f, baru)).most_common())
    print('seluruh depo per provinsi', sorted(collections.Counter(d['provinsi'] for d in D['DP']).items(), key=lambda x: -x[1]))
    print('lebih dari 50 km dari gardu induk terdata (tanpa gardu tumpuan):', luar)


if __name__ == '__main__':
    main()
