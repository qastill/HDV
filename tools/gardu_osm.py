#!/usr/bin/env python3
"""Isi gardu distribusi 20 kV terdekat untuk depo yang belum punya, dari OpenStreetMap (lewat Overture Maps, tanpa kunci).

    python3 tools/gardu_osm.py 2026-12-16.0 [listrik.json]     # listrik.json = singgahan unduhan, sebaiknya di luar repo

Yang dipakai hanya gardu distribusi hasil survei lapangan HOT/InaWARE 2017 (Jakarta) yang mencatat nama atau kode gardu
PLN, dalam 1 km dari depo. Gardu lain di OpenStreetMap tidak dipakai karena jenisnya tidak pasti. Titiknya sudah dilihat
pada citra Esri World Imagery zoom 19: gardu berukuran beberapa meter dan sering tertutup pohon, jadi citra satelit tidak
dapat dipakai untuk menemukan atau memastikan gardu distribusi. Pemetaannya tidak lengkap: gardu yang lebih dekat mungkin
ada. Kapasitas dan beban gardu tidak tercatat. Depo yang gardunya dari data PLN tidak diubah. Aman diulang.
Lisensi data: © kontributor OpenStreetMap, ODbL.
"""
import json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from impor_rekap import HTML, hav

BATAS_M = 1000


def tarik(rilis):
    import pyarrow.parquet as pq
    import overture_tarik as o
    t = o.S.get(f'{o.BASE}?list-type=2&prefix=release/{rilis}/theme=base/type=infrastructure/', timeout=60).text

    def satu(a):
        k, sz = a[0], int(a[1])
        f = o.Jauh(o.BASE + k, sz); f.seek(max(0, sz - (1 << 22))); f.read(min(sz, 1 << 22))
        pf, out = pq.ParquetFile(f), []
        for g in o.kena(pf):
            for r in pf.read_row_group(g, columns=['id', 'class', 'names', 'source_tags', 'bbox']).to_pylist():
                b = r['bbox']
                if r['class'] == 'substation' and o.BB[0] <= b['xmin'] <= o.BB[2] and o.BB[1] <= b['ymin'] <= o.BB[3]:
                    out.append(dict(c=r['class'], n=(r['names'] or {}).get('primary'), t=dict(r['source_tags'] or []),
                                    x=(b['xmin'] + b['xmax']) / 2, y=(b['ymin'] + b['ymax']) / 2))
        return out
    with ThreadPoolExecutor(6) as e:
        return [x for r in e.map(satu, re.findall(r'<Key>([^<]*)</Key>.*?<Size>(\d+)</Size>', t)) for x in r]


def main():
    simpan = sys.argv[2] if len(sys.argv) > 2 else None
    A = json.load(open(simpan)) if simpan and os.path.exists(simpan) else tarik(sys.argv[1])
    if simpan and not os.path.exists(simpan):
        json.dump(A, open(simpan, 'w'))
    G = [a for a in A if a['c'] == 'substation' and a['n'] and a['t'].get('substation') == 'distribution' and 'InAWARE' in a['t'].get('source', '')]
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D, n = json.loads(m.group(2)), 0
    for d in D['DP']:
        if d.get('gd_src') == 'osm':
            for k in ('gd_nama', 'gd_jarak_m', 'gd_lat', 'gd_lon', 'gd_src'):
                d.pop(k, None)
        if d.get('gd_nama'):
            continue
        b = min(((1000 * hav(d['lat'], d['lon'], g['y'], g['x']), g) for g in G if abs(g['y'] - d['lat']) < .01 and abs(g['x'] - d['lon']) < .01), key=lambda t: t[0], default=None)
        if b and b[0] <= BATAS_M:
            d.update(gd_nama=re.sub(r'\s+', ' ', b[1]['n']).strip(), gd_jarak_m=round(b[0]), gd_lat=round(b[1]['y'], 6), gd_lon=round(b[1]['x'], 6), gd_src='osm')
            n += 1
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    print(f'{len(G)} gardu survei; {n} depo diisi; {sum(1 for d in D["DP"] if d.get("gd_nama"))} dari {len(D["DP"])} depo punya gardu distribusi')


if __name__ == '__main__':
    main()
