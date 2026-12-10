#!/usr/bin/env python3
"""Tarik kandidat depo truk dan batas wilayah Indonesia dari Overture Maps (GeoParquet di S3, tanpa kunci).

    python3 tools/overture_tarik.py RILIS DIR_KELUARAN        # mis. 2026-11-18.0

Hasil: DIR_KELUARAN/kandidat.json (tempat usaha yang nama atau kategorinya berbau angkutan barang; saringan
kasar, penyaringan ketat dilakukan tools/tambah_depo_overture.py) dan DIR_KELUARAN/wil.pkl (batas 38 provinsi
dan 514 kabupaten/kota, disederhanakan ±300 m). Hanya blok data yang kotak batasnya menyentuh Indonesia
yang diunduh (permintaan Range), sekitar 0,6 GB dari 12 GB. Perlu: pyarrow, requests, shapely.
Lisensi data: Overture Maps Places — CDLA Permissive 2.0; Divisions — ODbL (turunan OpenStreetMap).
"""
import io, json, pickle, re, sys
import requests, shapely
import pyarrow.parquet as pq

BASE = 'https://overturemaps-us-west-2.s3.amazonaws.com/'
BB = (94.5, -11.5, 141.5, 6.5)
S = requests.Session()


class Jauh(io.RawIOBase):
    """Berkas jarak jauh yang dibaca per potong lewat HTTP Range."""
    def __init__(s, url, size, blok=3 << 20):
        s.url, s.size, s.pos, s.buf, s.b0, s.blok = url, size, 0, b'', 0, blok
    def readable(s): return True
    def seekable(s): return True
    def tell(s): return s.pos
    def seek(s, o, w=0):
        s.pos = o if w == 0 else (s.pos + o if w == 1 else s.size + o); return s.pos
    def _ambil(s, a, b):
        for _ in range(5):
            try:
                r = S.get(s.url, headers={'Range': f'bytes={a}-{b - 1}'}, timeout=120)
                if r.status_code in (200, 206): return r.content
            except requests.RequestException: pass
        raise IOError('gagal membaca ' + s.url)
    def read(s, n=-1):
        n = s.size - s.pos if n < 0 else min(n, s.size - s.pos)
        if n <= 0: return b''
        a, b = s.pos, s.pos + n
        if not (s.b0 <= a and b <= s.b0 + len(s.buf)):
            s.buf, s.b0 = s._ambil(a, min(s.size, max(b, a + s.blok))), a
        s.pos = b; return s.buf[a - s.b0:b - s.b0]
    def readinto(s, b):
        d = s.read(len(b)); b[:len(d)] = d; return len(d)


def berkas(prefix):
    t = S.get(BASE + '?list-type=2&prefix=' + prefix, timeout=60).text
    for k, sz in re.findall(r'<Key>([^<]*)</Key>.*?<Size>(\d+)</Size>', t):
        f = Jauh(BASE + k, int(sz)); f.seek(max(0, int(sz) - (1 << 22))); f.read(min(int(sz), 1 << 22))
        yield k, f, pq.ParquetFile(f)


def kena(pf, lagi=None):
    md = pf.metadata; ix = {md.schema.column(i).path: i for i in range(md.num_columns)}
    for g in range(md.num_row_groups):
        rg = md.row_group(g); st = lambda n: rg.column(ix[n]).statistics
        if lagi and not lagi(st): continue
        if st('bbox.xmax').max >= BB[0] and st('bbox.xmin').min <= BB[2] and st('bbox.ymax').max >= BB[1] and st('bbox.ymin').min <= BB[3]:
            yield g


NAMA = re.compile(r'pool|depo|truk|truck|trailer|ekspedisi|expedisi|cargo|kargo|logisti|angkut|transport|trans\b|kontainer|container|peti ?kemas|tbbm|terminal|bbm|garasi|pangkalan|dump|tanker|tangki|forward|freight|muatan|gudang|warehouse|emkl|dry ?port|parkir', re.I)
KAT = re.compile(r'truck|freight|cargo|logist|warehous|shipping|contain|fuel|haul|distribution|storage|trailer', re.I)


def tempat(rilis, out):
    rows, tot = [], 0
    for k, f, pf in berkas(f'release/{rilis}/theme=places/type=place/'):
        for g in kena(pf):
            for r in pf.read_row_group(g, columns=['id', 'confidence', 'names', 'addresses', 'basic_category', 'taxonomy', 'sources', 'operating_status', 'bbox']).to_pylist():
                x, y = r['bbox']['xmin'], r['bbox']['ymin']
                ad = (r['addresses'] or [{}])[0] or {}
                if not (BB[0] <= x <= BB[2] and BB[1] <= y <= BB[3]) or ad.get('country') not in ('ID', None): continue
                tot += 1
                tx = r['taxonomy'] or {}; kp = tx.get('primary') or r['basic_category'] or ''; nm = (r['names'] or {}).get('primary') or ''
                if NAMA.search(nm) or KAT.search(kp):
                    rows.append(dict(id=r['id'], n=nm, c=r['confidence'], x=x, y=y, loc=ad.get('locality'), kp=kp, st=r['operating_status'],
                                     src=[s.get('dataset') for s in (r['sources'] or [])]))
            print(k[-60:-48], g, tot, len(rows), flush=True)
    json.dump(rows, open(out + '/kandidat.json', 'w'))
    print(f'{tot} tempat di Indonesia dibaca, {len(rows)} kandidat kasar')


def wilayah(rilis, out):
    res = []
    for k, f, pf in berkas(f'release/{rilis}/theme=divisions/type=division_area/'):
        lagi = lambda st: not st('country').has_min_max or st('country').min <= 'ID' <= st('country').max
        for g in kena(pf, lagi):
            f.blok = 1 << 18
            t = pf.read_row_group(g, columns=['country', 'subtype', 'class', 'names', 'region']).to_pylist()
            idx = [i for i, r in enumerate(t) if r['country'] == 'ID' and r['subtype'] in ('region', 'county') and r['class'] == 'land']
            if not idx: continue
            f.blok = 1 << 23
            geo = pf.read_row_group(g, columns=['geometry']).column(0)
            for i in idx:
                gm = shapely.from_wkb(geo[i].as_py()).simplify(0.003, preserve_topology=True)
                res.append((t[i]['subtype'], (t[i]['names'] or {}).get('primary'), t[i]['region'], shapely.to_wkb(gm)))
    pickle.dump(res, open(out + '/wil.pkl', 'wb'))
    print(len(res), 'batas wilayah')


if __name__ == '__main__':
    tempat(sys.argv[1], sys.argv[2]); wilayah(sys.argv[1], sys.argv[2])
