#!/usr/bin/env python3
"""Isi gardu distribusi terdekat untuk depo di Jawa Barat yang belum punya, dari data gardu PLN Jawa Barat.

    python3 tools/gardu_pln.py gardu.json     # berkas PLN tidak disimpan di repo

gardu.json: daftar [lat, lon, kva, beban siang %, beban malam %, penyulang, kode, tanda koordinat]. Gardu yang koordinatnya
ditandai berbeda jauh dilewati. Batas jarak 3 km. Hanya depo di Jawa Barat, karena provinsi lain dilayani unit PLN lain.
"""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from impor_rekap import HTML, hav

G = [g for g in json.load(open(sys.argv[1])) if not g[7] and g[2]]
s = open(HTML, encoding='utf-8').read()
m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
D, n = json.loads(m.group(2)), 0
for d in D['DP']:
    if d.get('gd_nama') and d.get('gd_src') != 'pln' or d['provinsi'] != 'Jawa Barat':
        continue
    q = sorted(((1000 * hav(d['lat'], d['lon'], g[0], g[1]), g) for g in G if abs(g[0] - d['lat']) < .03 and abs(g[1] - d['lon']) < .03), key=lambda t: t[0])
    if not q or q[0][0] > 3000:
        continue
    r, g = q[0]
    b, K = max(g[3] or 0, g[4] or 0), [x[1] for x in q if x[0] <= 1000]
    d.update(gd_nama=g[6], gd_kode=g[6], gd_jarak_m=round(r), gd_kva=g[2], gd_beban_pct=round(b, 1),
             gd_kategori='OVERLOAD (>=100%)' if b >= 100 else 'WASPADA (80-100%)' if b >= 80 else 'NORMAL (30-80%)' if b >= 30 else 'UNDERLOAD (<30%)',
             penyulang=g[5], gd_n_1km=len(K), gd_kva_1km=round(sum(x[2] for x in K)),
             gd_sisa_kva_1km=round(sum(max(0, x[2] * (1 - max(x[3] or 0, x[4] or 0) / 100)) for x in K)),
             gd_lat=round(g[0], 6), gd_lon=round(g[1], 6), gd_src='pln')
    n += 1
s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + s[m.end(2):]
open(HTML, 'w', encoding='utf-8').write(s)
print(n, 'depo terisi')
