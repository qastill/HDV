#!/usr/bin/env python3
"""Impor daftar depo kontainer anggota ASDEKI (Asosiasi Depo Kontainer Indonesia) ke data tertanam.

    python3 -I tools/impor_asdeki.py ASDEKI.csv DIR/cocok.json DIR/wil.pkl

ASDEKI.csv  : ekspor basis data ASDEKI (kolom id_asdeki, nama_depo, kota, provinsi, dpw, latitude, longitude,
              kapasitas_teus, reefer_plug, jembatan_timbang, cctv, workshop, jenis_kontainer, tgl_input).
              Kolom kontak (telepon, whatsapp, email) TIDAK dibaca dan tidak disimpan.
cocok.json  : tempat Overture Maps yang namanya cocok dengan nama depo ASDEKI (dibuat dengan pembaca
              tools/overture_tarik.py); dipakai untuk depo yang di ASDEKI tidak punya koordinat.
wil.pkl     : batas provinsi dan kabupaten/kota (keluaran tools/overture_tarik.py).

Aturan (semuanya dari isi data, tanpa perkiraan):
- Satu depo = nama (tanpa PT/CV, tanda baca) + kota. Baris kembar digabung.
- Kapasitas 2.500 TEUs dengan reefer plug, jembatan timbang, CCTV, workshop semuanya "Ya" adalah isian bawaan
  formulir: 101 dari 121 baris persis begitu, dan depo yang sama yang diisi dua kali (mis. Java Sarana Mitra Sejati,
  Sricon, Karana Panorama) berbeda isinya. Jadi kapasitas 2.500 tidak dipakai, dan fasilitas serta jenis kontainer
  hanya dipakai dari baris yang benar-benar diisi (ada "Tidak", atau kapasitas selain 2.500).
- Titik: koordinat ASDEKI bila ada; bila tidak, depo di peta yang namanya memuat nama depo itu di kota yang sama;
  bila tidak ada, tempat Overture Maps yang namanya sama (yang satu diawali yang lain, panjangnya paling sedikit 60%
  yang lain), masih buka, bukan toko/rumah makan/sekolah dan sejenisnya, di kota yang sama (paling jauh 30 km dari
  pusat kota) dan di provinsi yang sama. Tanpa titik: depo hanya tercatat di daftar
  anggota (D.ASD), tidak di peta.
- Depo yang sudah ada di peta (D.DP) tidak ditambah lagi: sama bila namanya sama dan jaraknya kurang dari 8 km,
  atau (khusus koordinat dari ASDEKI) jaraknya kurang dari 120 m. Titik dari Overture hanya digabung lewat nama.
  Depo itu diberi keterangan keanggotaan ASDEKI (field `as`).
- Titik yang gagal cek citra satelit (TOLAK_TITIK, termasuk koordinat dari ASDEKI sendiri) tidak dipakai.
- Depo baru: jenis "Depo kontainer", gardu induk terdekat seperti tools/tambah_depo_overture.py. Pola dan
  sektor diisi dengan aturan yang sama dengan depo kontainer lain (dipakai hitungan skenario, tidak ditampilkan).
Aman diulang: depo bersumber ASDEKI dan field `as` dibuang dulu. Setelah ini jalankan tools/kab_kota.py dan
cek citra (tools/cek_citra.py) untuk depo baru.
"""
import csv, json, math, pickle, re, sys
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from tambah_depo_overture import Wilayah, hav, kab, PROV, JAUH_KM

HTML = 'pantau_hdv_depo_gardu.html'
SUMBER = 'ASDEKI'
PAKAI = ['id_asdeki', 'nama_depo', 'kota', 'provinsi', 'dpw', 'latitude', 'longitude', 'kapasitas_teus', 'reefer_plug',
         'jembatan_timbang', 'cctv', 'workshop', 'jenis_kontainer', 'tgl_input']
FAS = [('reefer_plug', 'reefer plug'), ('jembatan_timbang', 'jembatan timbang'), ('cctv', 'CCTV'), ('workshop', 'workshop')]
# pusat kota (untuk memastikan titik Overture berada di kota yang sama dengan catatan ASDEKI)
PUSAT = {'Jakarta Utara': (-6.13, 106.90), 'Surabaya': (-7.25, 112.75), 'Semarang': (-6.97, 110.42), 'Belawan': (3.78, 98.69),
         'Kuala Tanjung': (3.36, 99.45), 'Palembang': (-2.98, 104.76), 'Bandar Lampung': (-5.43, 105.26), 'Batam': (1.08, 104.03),
         'Samarinda': (-0.50, 117.15), 'Balikpapan': (-1.24, 116.85), 'Berau': (2.15, 117.49)}
KOTA_PROV = {'Palembang': 'Sumatera Selatan'}        # sumber menulis Sumatera Utara untuk satu depo di Palembang
# id ASDEKI yang titiknya gagal cek citra satelit (tools/cek_citra.py, hasil D/E): depo tetap tercatat sebagai
# anggota, tetapi tanpa titik di peta sampai koordinat yang benar didapat
TOLAK_TITIK = {'72': 'titik jatuh di permukiman padat, tidak ada lahan kontainer', '111': 'titik jatuh di lahan kosong', '29': 'koordinat ASDEKI jatuh di jalan raya',
               '40': 'titik jatuh di gedung perkantoran tepi tol', '100': 'titik jatuh di pertokoan padat pusat Medan'}
# tempat Overture yang namanya jelas depo itu tetapi tidak lolos aturan nama/kategori (salah ketik di sumber, kategori
# Overture keliru); tetap harus lolos cek citra satelit
TITIK_MANUAL = {'85': ('7e92fe07-d10a-4e4b-8a24-ca1435ecc55c', 'ASDEKI menulis "Arya Manggal Container", Overture "Arya Manggala Contena PT" berkategori bar')}
BUKAN = re.compile(r'restaurant|bakery|food|cafe|coffee|barber|beauty|salon|store|shop|river|school|church|mosque|hotel', re.I)   # kategori yang jelas bukan depo
nrm = lambda n: re.sub(r'\b(pt|cv|tbk|persero|ud|depo|depots?|containers?|kontainers?)\b|[^a-z0-9]', '', re.sub(r'\(.*?\)', '', (n or '').lower()))
nrm2 = lambda n: re.sub(r'\b(pt|cv|tbk|persero|ud)\b|[^a-z0-9]', '', (n or '').lower())
rapi = lambda n: re.sub(r'^PT\.\s*', 'PT ', re.sub(r'\s+', ' ', n or '').strip())


def baca(path):
    out = []
    for r in csv.DictReader(open(path, encoding='utf-8-sig')):
        r = {k: (r.get(k) or '').strip() for k in PAKAI}            # kolom kontak tidak dibaca
        r['provinsi'] = re.sub(r'(?i)^jawa timur$', 'Jawa Timur', r['provinsi'])
        r['provinsi'] = {'Riau Kepulauan': 'Kepulauan Riau'}.get(r['provinsi'], r['provinsi'])
        r['provinsi'] = KOTA_PROV.get(r['kota'], r['provinsi'])
        r['isi'] = r['kapasitas_teus'] != '2500' or any(r[k] == 'Tidak' for k, _ in FAS)
        out.append(r)
    return out


def gabung(R):
    G = {}
    for r in sorted(R, key=lambda r: (not r['isi'], r['tgl_input'])):  # baris yang benar-benar diisi didahulukan
        k = (nrm2(r['nama_depo']), r['kota'])
        if k not in G:
            G[k] = dict(r, ids=[r['id_asdeki']])
        else:
            g = G[k]; g['ids'].append(r['id_asdeki'])
            if not g['latitude'] and r['latitude']: g['latitude'], g['longitude'] = r['latitude'], r['longitude']
    for g in G.values():
        g['ids'] = sorted(g['ids'], key=int)
        g['kap'] = int(g['kapasitas_teus']) if g['isi'] and g['kapasitas_teus'].isdigit() and g['kapasitas_teus'] != '2500' else None
        g['fas'] = [l for k, l in FAS if g[k] == 'Ya'] if g['isi'] else None
        g['tanpa'] = [l for k, l in FAS if g[k] == 'Tidak'] if g['isi'] else None
        g['jenis'] = g['jenis_kontainer'] if g['isi'] else ''
    return list(G.values())


def mirip(k, n):
    """Nama sama: yang satu diawali yang lain dan panjangnya tidak jauh beda
    ("Kharisma" bukan "Dwipa Kharisma Mitra"; "Puninar Yusen Logistics" bukan "Yusen Logistics")."""
    return len(k) >= 6 and len(n) >= 6 and (n.startswith(k) or k.startswith(n)) and min(len(k), len(n)) / max(len(k), len(n)) >= 0.6


def titik_peta(g, DP):
    """Depo tanpa koordinat yang namanya sudah ada di peta, di kota yang sama."""
    k = nrm(g['nama_depo']); pc = PUSAT.get(g['kota'])
    if len(k) < 8 or not pc: return None
    L = [d for d in DP if d.get('lat') is not None and hav(pc[0], pc[1], d['lat'], d['lon']) <= 30 and (k in nrm(d['nama']) or k in nrm(d.get('perusahaan')))]
    return L[0] if len(L) == 1 else None


def titik_overture(g, C, W):
    k = nrm(g['nama_depo']); pc = PUSAT.get(g['kota'])
    if len(k) < 6 or not pc: return None
    L = [c for c in C if mirip(k, nrm(c['n'])) and c.get('st') not in ('permanently_closed', 'temporarily_closed') and not BUKAN.search(c.get('kp') or '')
         and hav(pc[0], pc[1], c['y'], c['x']) <= 30 and PROV.get(p := W.cari('region', c['x'], c['y']), p) == g['provinsi']]
    if not L: return None
    L.sort(key=lambda c: (not re.search(r'depo|depot|container|kontainer|yard|terminal', c['n'], re.I), -(c['c'] or 0)))
    return L[0]


def main():
    R = baca(sys.argv[1]); C = json.load(open(sys.argv[2], encoding='utf-8')); W = Wilayah(sys.argv[3])
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    lama = [d for d in D['DP'] if d.get('sumber', '').split(' ')[0] != SUMBER]
    for d in lama: d.pop('as', None)
    GI = [g for g in D['GI'] if g.get('lat') is not None]
    A = gabung(R)
    no = max(int(d['id'].split('-')[1]) for d in D['DP'] if d.get('sumber', '').split(' ')[0] != SUMBER)
    no0 = no; baru, ASD, nt = [], [], {'asdeki': 0, 'peta': 0, 'overture': 0, 'tanpa': 0}
    for g in sorted(A, key=lambda g: (g['provinsi'], g['kota'], g['nama_depo'])):
        if set(g['ids']) & set(TOLAK_TITIK):
            la, lo, asal = None, None, 'tanpa'
        elif g['latitude']:
            la, lo, asal = float(g['latitude']), float(g['longitude']), 'asdeki'
        elif titik_peta(g, lama):
            d = titik_peta(g, lama); la, lo, asal = d['lat'], d['lon'], 'peta'
        else:
            man = [TITIK_MANUAL[i][0] for i in g['ids'] if i in TITIK_MANUAL]
            c = next((c for c in C if c['id'] in man), None) if man else titik_overture(g, C, W)
            la, lo, asal = (c['y'], c['x'], 'overture') if c else (None, None, 'tanpa')
        nt[asal] += 1
        info = {'i': g['ids'], 'w': g['dpw'].replace('DPW ASDEKI ', ''), 'kap': g['kap'], 'f': g['fas'], 'ft': g['tanpa'], 'j': g['jenis']}
        info = {k: v for k, v in info.items() if v not in (None, '', [])}
        dp = None
        if la is not None:
            x = nrm(g['nama_depo'])
            sama = [(hav(la, lo, d['lat'], d['lon']), d) for d in lama + baru if d.get('lat') is not None]
            sama = [(km, d) for km, d in sama if (km < 0.12 and asal == 'asdeki') or (km < 8 and len(x) >= 6 and (x in nrm(d['nama']) or x in nrm(d.get('perusahaan'))))]
            if sama:
                d = min(sama, key=lambda t: t[0])[1]
                d.setdefault('as', {'i': [], 'n': []}); d['as']['i'] += g['ids']; d['as']['n'].append(rapi(g['nama_depo']))
                for k in ('w', 'kap', 'f', 'ft', 'j'):
                    if k in info: d['as'][k] = info[k]
                dp = d['id']
            else:
                no += 1; prov = W.cari('region', lo, la)
                d = dict(nama=rapi(g['nama_depo']), perusahaan=rapi(g['nama_depo']), lat=round(la, 7), lon=round(lo, 7),
                         lokasi=kab(W.cari('county', lo, la)) or g['kota'], provinsi=PROV.get(prov, prov) or g['provinsi'],
                         tipe_fasilitas='Depo kontainer', pola_operasi_iesr='Pelabuhan', keyakinan='tinggi',
                         source_id='ASDEKI-' + '-'.join(g['ids']), sumber=SUMBER if asal == 'asdeki' else SUMBER + ' (titik dari Overture Maps)',
                         komoditas_indikatif='General cargo ekspor-impor (kontainer)', jumlah_truk='', id=f'DEPO-{no:03d}',
                         **{'as': dict(info, n=[rapi(g['nama_depo'])])})
                km, gi = min(((hav(la, lo, x['lat'], x['lon']), x) for x in GI), key=lambda t: t[0])
                d.update(gi_id=gi['id'], gi_n=gi['n'], gi_km=round(km, 2), gi_v=gi.get('v'), gi_mva=gi.get('mva'), gi_ld=gi.get('ld'),
                         gi_ldmax=gi.get('ldmax'), gi_lat=gi['lat'], gi_lon=gi['lon'], siap='A' if km <= 5 else 'B' if km <= 10 else 'C')
                if km > JAUH_KM:
                    d.update(gi_jauh_km=d['gi_km'], gi_jauh_n=d['gi_n'], siap='C')
                    d.update({k: None for k in ('gi_id', 'gi_n', 'gi_km', 'gi_v', 'gi_mva', 'gi_ld', 'gi_ldmax', 'gi_lat', 'gi_lon')})
                baru.append(d); dp = d['id']
        ASD.append(dict(n=rapi(g['nama_depo']), k=g['kota'], p=g['provinsi'], **info, dp=dp))
    D['DP'] = lama + baru; D['ASD'] = ASD
    out = json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    open(HTML, 'w', encoding='utf-8').write(s[:m.start(2)] + out + s[m.end(2):])
    sm = sum(1 for d in lama if 'as' in d)
    print(f'{len(R)} baris, {len(A)} depo unik. Titik: ASDEKI {nt["asdeki"]}, nama sama di peta {nt["peta"]}, Overture {nt["overture"]}, tanpa titik {nt["tanpa"]}.')
    print(f'{sm} depo peta yang sudah ada ditandai anggota ASDEKI; {len(baru)} depo baru ({no0 + 1}–{no}); total {len(D["DP"])} depo.')
    print('berisi kapasitas:', sum(1 for a in ASD if 'kap' in a), '| berisi fasilitas:', sum(1 for a in ASD if 'f' in a or 'ft' in a))


if __name__ == '__main__':
    main()
