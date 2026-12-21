#!/usr/bin/env python3
"""Terapkan pembersihan diary travel-diary sopir (tools/impor_rantai.py: rapikan) ke data yang sudah tertanam.

    python3 -I tools/rapikan_diary.py NJBRB

Untuk tiap lembar F3 pool itu: lama singgah di tujuan diisi dari jam berangkat berikutnya dikurangi jam tiba
(sumber tidak punya kolom lama singgah, sehingga cek logika membacanya sebagai celah waktu), dan perjalanan di
bawah 5 km/jam diberi catatan. Sama dengan yang dilakukan pengimpor bila dijalankan ulang. Aman diulang.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from impor_rantai import rapikan
from impor_rekap import HTML

pool = sys.argv[1]
s = open(HTML, encoding='utf-8').read()
m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
D = json.loads(m.group(2))
n = l = c = 0
for k, r in D['SV'].items():
    if r.get('k') != 'f3' or r.get('pool') != pool or not r['data'].get('trips'):
        continue
    T = r['data']['trips']; a = sum('lama' in t for t in T); b = sum('cat' in t for t in T)
    rapikan(T, r['data'].get('odo_awal'))
    n += 1; l += sum('lama' in t for t in T) - a; c += sum('cat' in t for t in T) - b
out = json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
open(HTML, 'w', encoding='utf-8').write(s[:m.start(2)] + out + s[m.end(2):])
print(f'{n} lembar {pool}: lama singgah diisi {l}, catatan {c}')
